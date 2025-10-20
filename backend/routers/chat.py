import json
import logging
import os
from typing import Optional, List, Any, AsyncGenerator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage, AnyMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.checkpoint.memory import MemorySaver
from langgraph.prebuilt import create_react_agent
from pydantic import BaseModel

from backend import config
from backend.config import MODEL_NAME, LOG_LEVEL
from backend.tools.phone_by_budget import PhoneByBudgetTool
from backend.tools.phone_knowledge import PhoneKnowledgeTool

logger = logging.getLogger(__name__)


# Initialization

class ChatHistory(BaseModel):
    query: str
    response: str


class AgentChatRequest(BaseModel):
    message: str
    history: Optional[List[ChatHistory]] = []
    user_id: str


SYSTEM_PROMPT = []


def system_prompt(file_path: str) -> None:
    """
    Read the system prompt from the file
    Parameters
    ----------
    file_path: str
            Path where system prompt file is located
    Returns
    -------

    """
    with open(file_path, "r") as file:
        for line in file:
            SYSTEM_PROMPT.append(line)


def format_chat_history(agent_chat_request: AgentChatRequest) -> AnyMessage:
    """
    Format chat history from agent and user chat history
    Parameters
    ----------
    agent_chat_request: AgentChatRequest
                    History of human agent chat interaction

    Returns
    -------
    AnyMessage

    """
    formatted_messages = []

    formatted_messages.append(
        SystemMessage(
            content=SYSTEM_PROMPT,
            name="System",
        )
    )
    for history in agent_chat_request.history:
        formatted_messages.append(HumanMessage(content=history.query, name="User"))
        formatted_messages.append(AIMessage(content=history.response, name="Model"))
    formatted_messages.append(
        HumanMessage(content=agent_chat_request.message, name="User")
    )
    return formatted_messages


def extract_products_from_tool_result(tool_content: str) -> List[dict]:
    """
    Extract product information from tool results
    Parameters
    ----------
    tool_content: str
            Raw tool result content

    Returns
    -------
    List[dict]: List of product dictionaries
    """
    products = []
    try:
        # Try to parse as JSON first
        parsed = json.loads(tool_content)

        # Handle different response formats
        if isinstance(parsed, list):
            for item in parsed:
                if isinstance(item, dict):
                    products.append(extract_product_info(item))
        elif isinstance(parsed, dict):
            # Single product or nested structure
            if 'products' in parsed:
                for item in parsed['products']:
                    products.append(extract_product_info(item))
            elif 'model' in parsed or 'brand' in parsed or 'name' in parsed:
                products.append(extract_product_info(parsed))
    except json.JSONDecodeError:
        # If not JSON, try to extract info from text
        pass

    return products


def extract_product_info(data: dict) -> dict:
    """
    Extract and normalize product information
    Parameters
    ----------
    data: dict
            Raw product data

    Returns
    -------
    dict: Normalized product information
    """
    # Build product name from brand and model
    brand = data.get('brand', '')
    model = data.get('model', '')
    name = f"{brand} {model}".strip() if brand or model else data.get('name', 'Unknown')

    product = {
        'name': name,
        'brand': data.get('brand'),
        'model': data.get('model'),
        'image': data.get('image') or data.get('image_url') or data.get('img'),
        'price': data.get('price_inr') or data.get('price') or data.get('cost'),
        'camera_score': data.get('camera_score'),
        'camera_mp': data.get('camera_mp'),
        'battery_mah': data.get('battery_mah'),
        'buy_link': data.get('buy_link') or data.get('url') or data.get('link'),
        'specs': {}
    }

    # Extract specs from nested specs object if it exists
    if 'specs' in data and isinstance(data['specs'], dict):
        for key, value in data['specs'].items():
            # Handle features array specially
            if key == 'features' and isinstance(value, list):
                product['specs'][key] = ', '.join(value)
            else:
                product['specs'][key] = value

    # Also extract top-level spec fields
    direct_spec_keys = ['ram', 'storage', 'processor', 'cpu', 'battery', 'camera',
                        'display', 'screen_size', 'os', 'rating', 'charging']

    for key in direct_spec_keys:
        if key in data and data[key] and key not in product['specs']:
            product['specs'][key] = data[key]

    return product


async def generate(formatted_chat_history: list, memory_config: dict) -> AsyncGenerator[str, Any]:
    """

    Parameters
    ----------
    formatted_chat_history: list
                Chat history of human agent chat interaction
    memory_config: dict
                Memory configuration of the agent
    Returns
    -------
        JSON with tool info and product cards
    """
    async for chunk in agent_executor.astream(
            input={"messages": formatted_chat_history},
            config=memory_config,
            stream_mode="updates",
    ):
        try:
            if "agent" in chunk and chunk["agent"]["messages"][0].content != "":
                yield (
                        json.dumps(
                            {
                                "type": "answer",
                                "content": chunk["agent"]["messages"][0].content,
                            }
                        )
                        + "\n"
                )

            if "agent" in chunk and chunk["agent"]["messages"][0].content == "":
                for message in chunk["agent"]["messages"]:
                    tool = message.additional_kwargs
                    if tool:
                        if LOG_LEVEL == logging.DEBUG:
                            yield (
                                    json.dumps(
                                        {
                                            "type": "tool_name",
                                            "content": tool["function_call"]["name"],
                                        }
                                    )
                                    + "\n"
                            )
                            if tool["function_call"]["arguments"] == {}:
                                yield (
                                        json.dumps(
                                            {
                                                "type": "tool_args",
                                                "content": "No arguments",
                                            }
                                        )
                                        + "\n"
                                )
                            else:
                                yield (
                                        json.dumps(
                                            {
                                                "type": "tool_args",
                                                "content": tool["function_call"]["arguments"],
                                            }
                                        )
                                        + "\n"
                                )

            if "tools" in chunk:
                for tool in chunk["tools"]["messages"]:
                    if tool.content != "":
                        # Send the raw tool content
                        yield (
                                json.dumps(
                                    {
                                        "type": "tool_content",
                                        "content": tool.content,
                                    }
                                )
                                + "\n"
                        )

                        # Extract and send product cards if available
                        products = extract_products_from_tool_result(tool.content)
                        if products:
                            yield (
                                    json.dumps(
                                        {
                                            "type": "products",
                                            "content": products,
                                        }
                                    )
                                    + "\n"
                            )
        except Exception as e:
            logger.error(f"Error at tool parser: {e}")
            yield (
                    json.dumps({"type": "answer", "content": f"{config.ERROR_MESSAGE}"})
                    + "\n"
            )


GEMINI_API_KEY = os.getenv("GEMINI_KEY")
if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY environment variable not set")

system_prompt("./backend/system_prompt.txt")

model = ChatGoogleGenerativeAI(google_api_key=GEMINI_API_KEY, model=MODEL_NAME)

tools = [PhoneKnowledgeTool(),
         PhoneByBudgetTool()]

memory = MemorySaver()
agent_executor = create_react_agent(model=model, tools=tools, checkpointer=memory)

router = APIRouter()


@router.post("/chat")
async def post_chat(
        agent_chat_request: AgentChatRequest,
):
    formatted_chat_history: list = format_chat_history(agent_chat_request=agent_chat_request)
    memory_config = {"configurable": {"thread_id": agent_chat_request.user_id}}

    return StreamingResponse(generate(formatted_chat_history, memory_config), media_type="application/json")