
import asyncio
import sys
import os
from unittest.mock import MagicMock, AsyncMock

# Add project root to path
sys.path.append(os.getcwd())

# Mock dependencies BEFORE importing the module under test
sys.modules["backend.app.services.supabase_client"] = MagicMock()
sys.modules["backend.app.services.llm"] = MagicMock()
sys.modules["langgraph_agent.graph.prompts.personas"] = MagicMock()

# Setup mocks
mock_supabase = MagicMock()
sys.modules["backend.app.services.supabase_client"].get_supabase.return_value = mock_supabase

mock_llm_client = MagicMock()
mock_llm_client.chat.completions.create = AsyncMock()
sys.modules["backend.app.services.llm"].get_llm_client.return_value = mock_llm_client
sys.modules["backend.app.services.llm"].MODEL = "test-model"

# Mock Persona Prompts
sys.modules["langgraph_agent.graph.prompts.personas"].PERSONA_PROMPTS = {
    "calm_analyst": {"system": "You are a calm analyst."}
}

# Now import the module to test
from backend.app.routers.content import update_draft, DraftUpdate

async def test_update_draft_reprompt():
    print("Testing update_draft with reprompt...")

    # 1. Setup Mock Data
    draft_id = "test-draft-123"
    original_content = "Original post content."
    reprompt_instruction = "Make it more funny."
    
    # Mock Supabase response for fetching the draft
    mock_draft_data = {
        "id": draft_id,
        "content": original_content,
        "ticker": "AAPL",
        "platform": "x",
        "persona": "calm_analyst",
        "status": "pending"
    }
    
    # Setup the chain for: sb.table().select().eq().single().execute()
    mock_select_builder = MagicMock()
    mock_select_builder.eq.return_value.single.return_value.execute.return_value = MagicMock(data=mock_draft_data)
    mock_supabase.table.return_value.select.return_value = mock_select_builder

    # Mock LLM response
    new_generated_content = "Original post content. (Funny version)"
    mock_llm_response = MagicMock()
    mock_llm_response.choices = [MagicMock(message=MagicMock(content=new_generated_content))]
    mock_llm_client.chat.completions.create.return_value = mock_llm_response

    # Mock Supabase response for update
    # Chain: sb.table().update().eq().execute()
    mock_update_builder = MagicMock()
    mock_update_builder.eq.return_value.execute.return_value = MagicMock(data=[{**mock_draft_data, "content": new_generated_content}])
    mock_supabase.table.return_value.update.return_value = mock_update_builder

    # 2. Call the function
    update_req = DraftUpdate(reprompt=reprompt_instruction)
    result = await update_draft(draft_id, update_req)

    # 3. Verify Results
    print("\n--- Verification Results ---")
    
    # Verify Supabase Get
    mock_supabase.table.assert_any_call("content_drafts")
    # We can be more specific if needed, but checking the call meant we tried to fetch

    # Verify LLM Call
    mock_llm_client.chat.completions.create.assert_called_once()
    call_args = mock_llm_client.chat.completions.create.call_args
    print(f"LLM called with model: {call_args.kwargs['model']}")
    print(f"LLM messages: {call_args.kwargs['messages']}")
    
    # Verify the reprompt instruction is in the user message
    # messages[0] is general system prompt
    # messages[1] is persona system prompt
    # messages[2] is user prompt
    user_msg = call_args.kwargs['messages'][2]['content']
    if reprompt_instruction in user_msg:
        print("PASS: Reprompt instruction found in LLM prompt.")
    else:
        print("FAIL: Reprompt instruction NOT found in LLM prompt.")

    # Verify Supabase Update
    # We expect update to be called with new content
    expected_update = {"content": new_generated_content, "persona": "calm_analyst", "status": "pending"}
    mock_supabase.table.return_value.update.assert_called_with(expected_update)
    print("PASS: Supabase update called with new content.")
    
    # Verify Result Return
    if result["draft"]["content"] == new_generated_content:
        print(f"PASS: Function returned new content: {result['draft']['content']}")
    else:
         print(f"FAIL: Function returned unexpected content: {result}")

if __name__ == "__main__":
    asyncio.run(test_update_draft_reprompt())
