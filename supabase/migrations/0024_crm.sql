-- ============================================================
-- CRM Tables
-- Internal messaging hub — WhatsApp (and future channels)
-- conversations: one thread per person (+ optional assignee)
-- messages: individual in/out messages, provider-agnostic
-- ============================================================

CREATE TYPE conversation_status AS ENUM ('open', 'pending', 'resolved');
CREATE TYPE message_direction AS ENUM ('inbound', 'outbound');
CREATE TYPE message_status AS ENUM ('queued', 'sent', 'delivered', 'read', 'failed');

CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  person_id uuid NOT NULL REFERENCES people(id),        -- the customer
  assignee_id uuid REFERENCES people(id),               -- staff member handling it
  channel text NOT NULL DEFAULT 'whatsapp',
  status conversation_status NOT NULL DEFAULT 'open',

  subject text,                                         -- optional thread topic
  follow_up_at timestamptz,                             -- next action reminder
  last_message_at timestamptz,
  last_message_preview text,
  unread_count integer NOT NULL DEFAULT 0,

  -- Provider linkage (for threads created by inbound webhooks)
  provider text,                                        -- 'meta' | 'twilio' | 'waha' | ...
  provider_thread_id text,                              -- provider's conversation/chat id

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

CREATE INDEX idx_conversations_person_id ON conversations(person_id);
CREATE INDEX idx_conversations_assignee_id ON conversations(assignee_id);
CREATE INDEX idx_conversations_status ON conversations(status);
CREATE INDEX idx_conversations_last_message_at ON conversations(last_message_at DESC);
CREATE UNIQUE INDEX idx_conversations_provider_thread
  ON conversations(provider, provider_thread_id)
  WHERE provider_thread_id IS NOT NULL;

CREATE TRIGGER conversations_updated_at
  BEFORE UPDATE ON conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  direction message_direction NOT NULL,
  body text NOT NULL,
  status message_status NOT NULL DEFAULT 'sent',
  sent_at timestamptz NOT NULL DEFAULT now(),

  sender_id uuid REFERENCES people(id),                 -- staff sender (outbound only)

  -- Provider linkage for dedupe + delivery receipts
  provider text,
  provider_message_id text,
  raw_payload jsonb,                                    -- original webhook body (debug)

  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id, sent_at);
CREATE UNIQUE INDEX idx_messages_provider_message_id
  ON messages(provider, provider_message_id)
  WHERE provider_message_id IS NOT NULL;

-- Keep conversation.last_message_* fresh on insert
CREATE OR REPLACE FUNCTION public.update_conversation_on_message()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.sent_at,
      last_message_preview = left(NEW.body, 120),
      unread_count = CASE WHEN NEW.direction = 'inbound'
                          THEN unread_count + 1 ELSE unread_count END,
      status = CASE WHEN NEW.direction = 'inbound' AND status = 'resolved'
                    THEN 'open'::conversation_status ELSE status END,
      updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER messages_update_conversation
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_conversation_on_message();

-- RLS: staff+ manage conversations (customer comms is operational data)
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_all_conversations ON public.conversations
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_messages ON public.messages
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));

COMMENT ON TABLE conversations IS 'CRM message threads — one per person+channel, provider-agnostic.';
COMMENT ON TABLE messages IS 'Individual messages in a conversation. Outbound rows start queued until a WhatsApp provider is wired.';
