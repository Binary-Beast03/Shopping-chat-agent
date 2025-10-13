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


def system_prompt(file_path:str)->None:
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


async def generate(formatted_chat_history:list, memory_config:dict) -> AsyncGenerator[str, Any]:
    """

    Parameters
    ----------
    formatted_chat_history: list
                Chat history of human agent chat interaction
    memory_config: dict
                Memory configuration of the agent
    Returns
    -------
        JSON with tool info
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
                        yield (
                                json.dumps(
                                    {
                                        "type": "tool_content",
                                        "content": tool.content,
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
