import json
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types
from supabase import create_client, Client
import logging

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

load_dotenv()
# --- Load Supabase ---
supabase_url = os.environ["SUPABASE_URL"]
supabase_key = os.environ["SUPABASE_KEY"]
supabase: Client = create_client(supabase_url, supabase_key)

# --- Load Gemini Embeddings Client ---
client = genai.Client(api_key=os.getenv("GEMINI_KEY"))
EMBED_MODEL = "gemini-embedding-001"

EMBED_SIZE = 1024


def get_gemini_embedding(text: str)->list:
    """Return embedding vector from Gemini API"""
    result = client.models.embed_content(
        model=EMBED_MODEL,
        contents=text,
        config=types.EmbedContentConfig(output_dimensionality=EMBED_SIZE)
    )
    return result.embeddings[0].values


def phone_exists(id: int) -> bool:
    """Check if phone already exists in Supabase"""
    res = supabase.table("phones").select("id").eq("id", id).execute()
    return len(res.data) > 0

if __name__ == "__main__":

    # --- Load local data ---
    for file in Path(__file__).parent.glob("phones_*.json"):
        with open(file) as f:
            phones = json.load(f)


        for phone in phones:
            brand = phone.get("brand")
            model = phone.get("model")
            id = phone.get("id")
            if phone_exists(id):
                logger.info(f"Skipping {brand} {model} — already exists.")
                continue

            # --- Create text representation for embedding ---
            text = (
                f"{phone['brand']} {phone['model']} ₹{phone['price_inr']}. "
                f"Camera: {phone.get('camera_mp')}MP (Score {phone.get('camera_score', 0)}). "
                f"Battery: {phone.get('battery_mah')}mAh. Chipset: {phone.get('chipset')}."
            )

            # --- Generate Gemini Embedding ---
            vector = get_gemini_embedding(text)
            phone["embedding"] = vector

            # --- Insert into Supabase ---
            res = supabase.table("phones").insert(phone).execute()
            logger.info(f"Inserted: {brand} {model}")
