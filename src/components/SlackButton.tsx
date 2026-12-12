"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { notifySlack } from "@/lib/actions";
import { btn } from "./ui";

/** Sends the caption, tags, hashtags and media links to Slack for whoever posts it by hand. */
export function SlackButton({ postId, say }: { postId: string; say: (tone: "ok" | "bad", text: string) => void }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <button type="button" disabled={pending} className={btn.ghost} onClick={() => start(async () => {
      const r = await notifySlack(postId);
      if (r.ok) { setSent(true); say("ok", "Sent to Slack."); } else say("bad", r.error ?? "Couldn't send to Slack.");
    })}>
      <Send size={15} /> {sent ? "Sent. Send again" : "Send to Slack"}
    </button>
  );
}
