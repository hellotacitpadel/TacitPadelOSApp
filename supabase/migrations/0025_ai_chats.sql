-- ============================================================
-- AI Assistant chat history
-- ai_conversations: one chat session per staff user
-- ai_messages: individual messages, owner-scoped (private)
-- ============================================================

CREATE TABLE ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text,                                        -- first user message, truncated

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_ai_conversations_user ON ai_conversations(user_id, updated_at DESC);

CREATE TRIGGER ai_conversations_updated_at
  BEFORE UPDATE ON ai_conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TABLE ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  conversation_id uuid NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,

  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_ai_messages_conversation ON ai_messages(conversation_id, created_at);

-- RLS: strictly owner-scoped — AI chats are private to each staff user
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY owner_all_ai_conversations ON public.ai_conversations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY owner_all_ai_messages ON public.ai_messages
  FOR ALL USING (
    EXISTS (SELECT 1 FROM ai_conversations c
            WHERE c.id = conversation_id AND c.user_id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM ai_conversations c
            WHERE c.id = conversation_id AND c.user_id = auth.uid())
  );

COMMENT ON TABLE ai_conversations IS 'AI assistant chat sessions — private per staff user.';
COMMENT ON TABLE ai_messages IS 'Individual AI chat messages (user + assistant).';
