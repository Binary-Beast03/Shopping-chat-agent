import logging
import os

from dotenv import load_dotenv
from google import genai
from google.genai import types
from supabase import create_client

# Load Supabase

load_dotenv()
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_KEY")
gemini_key = os.getenv("GEMINI_KEY")
supabase = create_client(supabase_url, supabase_key)
client = genai.Client(api_key=gemini_key)
model_name = "gemini-embedding-001"
embedding_size = 1024
# Configure logging to a file
logging.basicConfig(
    filename='populate_supabase.log',
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    filemode='a'
)


def search_supabase(query):
    result = client.models.embed_content(model=model_name,
                                         contents=query,
                                         config=types.EmbedContentConfig(output_dimensionality=embedding_size))

    vector = result.embeddings[0].values
    result = supabase.rpc("match_phones", {
        "query_embedding": vector,
        "match_threshold": 0.5,
        "match_count": 5
    }).execute()
    return result.data


if __name__ == '__main__':
    res = search_supabase("best phone phone with camera score above 8")
    print(res)
