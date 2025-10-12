from supabase import create_client, Client
import os
from dotenv import load_dotenv

# Load environment variables from .env file (optional but recommended)
load_dotenv()

def init_supabase() -> Client:
    """
    Initialize and return a Supabase client.
    Reads SUPABASE_URL and SUPABASE_KEY from environment variables.
    """
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")

    if not url or not key:
        raise ValueError("Missing SUPABASE_URL or SUPABASE_KEY environment variables.")

    supabase: Client = create_client(url, key)
    return supabase