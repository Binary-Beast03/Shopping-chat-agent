from typing import Type

from langchain_core.tools import BaseTool
from pydantic import BaseModel, Field

from backend.config import PHONE_TABLE_NAME
from utils.db_connection import init_supabase


class PhoneKnowledgeInput(BaseModel):
    model_name: str = Field(description="Model name of phone Ex: Iphone 16")
    brand: str = Field(description="Brand name of phone Ex: Samsung")



class PhoneKnowledgeTool(BaseTool):
    name: str = "phone_knowledge"
    description: str = "Give details about phone/mobile every briefly"
    args_schema: Type[BaseModel] = PhoneKnowledgeInput

    def _run(self, **kwargs):
        args = PhoneKnowledgeInput.model_validate(kwargs)
        try:
            response = (
                init_supabase()
                .table(PHONE_TABLE_NAME)
                .select("brand","model","specs")
                .like("brand", f"%{args.brand}%")
                .like("model", f"%{args.model_name}%")
                .execute()
            )
            return response.data[0]

        except Exception as e:
            print(e)
            return "Error"




