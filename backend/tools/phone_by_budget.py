from enum import Enum
from typing import Type

from fastapi import HTTPException
from langchain_core.tools import BaseTool
from pydantic import BaseModel, Field

from backend.config import PHONE_TABLE_NAME
from utils.db_connection import init_supabase
import logging

logger = logging.getLogger(__name__)

class PhoneOrderColumn(str, Enum):
    """Enum for phone table columns that can be used for ordering"""
    PRICE_INR = "price_inr"
    CAMERA_SCORE = "camera_score"
    CAMERA_MP = "camera_mp"
    BATTERY_MAH = "battery_mah"
    BRAND = "brand"
    MODEL = "model"


class PhoneByBudgetInput(BaseModel):
    """Input schema for searching phones by budget."""
    phone_price: int = Field(description="budget or range of phone price")
    order_by: PhoneOrderColumn = Field(
        default=PhoneOrderColumn.PRICE_INR,
        description="Column to order results by"
    )


class PhoneByBudgetTool(BaseTool):
    name: str = "phone_by_budget"
    description: str = "search phone by budget Ex: Best phone under 20k"
    args_schema: Type[BaseModel] = PhoneByBudgetInput

    def _run(self, **kwargs):
        args = PhoneByBudgetInput.model_validate(kwargs)

        try:
            response = (
                init_supabase()
                .table(PHONE_TABLE_NAME)
                .select("brand, model, price_inr, camera_score", "specs", "camera_mp", "battery_mah", "buy_link")
                .lt("price_inr", args.phone_price)
                .order(args.order_by.value, desc=True)
                .limit(5)
                .execute()
            )
            logger.debug(f"Used tool PhoneByBudget with response {response}")
            return response.data
        except Exception:
            raise HTTPException(status_code=500, detail="Something went wrong")

