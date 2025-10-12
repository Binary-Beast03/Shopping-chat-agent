import os

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import API_VERSION, LOG_PATH
from backend.logger import LoggingMiddleware
from backend.routers import chat, health
import logging

logging.basicConfig(filename=LOG_PATH, level=logging.DEBUG)
logger = logging.getLogger("main")
load_dotenv()

FRONTEND_URL = os.getenv("NEXT_PUBLIC_API_URL_FRONTEND")

app = FastAPI()

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", f"{FRONTEND_URL}", "http://192.168.224.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(LoggingMiddleware)

PREFIX = f"/api/{API_VERSION}"
app.include_router(health.router, prefix=PREFIX)
app.include_router(chat.router, prefix=PREFIX)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
