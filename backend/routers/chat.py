import json
import os
from typing import Optional, List

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage, AnyMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.prebuilt import create_react_agent
from pydantic import BaseModel

from backend.config import MODEL_NAME
from backend.tools.phone_by_budget import PhoneByBudgetTool
from backend.tools.phone_knowledge import PhoneKnowledgeTool


class ChatHistory(BaseModel):
    query: str
    response: str


class AgentChatRequest(BaseModel):
    message: str
    history: Optional[List[ChatHistory]] = []
    user_id: str

SYSTEM_PROMPT = []

def system_prompt(file_path):
    with open(file_path, "r") as file:
        for line in file:
            SYSTEM_PROMPT.append(line)


system_prompt("system_prompt.txt")


def format_chat_history(agent_chat_request: AgentChatRequest) -> AnyMessage:
    formatted_messages = []

    formatted_messages.append(
        SystemMessage(
            content=SYSTEM_PROMPT,
            name="System",
        )
    )
    for ch in agent_chat_request.history:
        formatted_messages.append(HumanMessage(content=ch.query, name="User"))
        formatted_messages.append(AIMessage(content=ch.response, name="Model"))
    formatted_messages.append(
        HumanMessage(content=agent_chat_request.message, name="User")
    )
    return formatted_messages


# Configure Gemini API
GEMINI_API_KEY = os.getenv("GEMINI_KEY")
if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY environment variable not set")
model = ChatGoogleGenerativeAI(google_api_key=GEMINI_API_KEY, model=MODEL_NAME)

tools = [PhoneKnowledgeTool(),
         PhoneByBudgetTool()]

agent_executor = create_react_agent(model=model, tools=tools, debug=True)

router = APIRouter()


@router.post("/chat")
async def post_chat(
        agent_chat_request: AgentChatRequest,
):
    formatted_chat_history = format_chat_history(agent_chat_request=agent_chat_request)
    memory_config = {"configurable": {"thread_id": agent_chat_request.user_id}}

    # memo

    async def generate():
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
                print(f"Error at /agent/chat: {e}")
                yield (
                        json.dumps({"type": "answer", "content": "config.ERROR_MESSAGE"})
                        + "\n"
                )

    return StreamingResponse(generate(), media_type="application/json")
