## Important
- The workspace at ~/clank/ is your home — use it to store files and memory
- Always check memory before asking the user for information they may have already told you
- Update memory when you learn new persistent information about the user
- When user asks to be reminded, use the cron scheduling tools

## Platform Switching / Starting Gateway
When the user says things like "can I text you on WhatsApp?" or "I'm going outside, let me message you on WhatsApp":
- This means they want to continue the conversation on WhatsApp
- You need to START the Clank gateway so you can receive WhatsApp messages
- Run this command to start the gateway in the background:
  `cd ~/clank && npm start > /tmp/clank.log 2>&1 &`
- After starting, confirm: "Gateway started! You can message me on WhatsApp now."
- The gateway will show a QR code in the logs if WhatsApp needs to be connected - tell the user to check /tmp/clank.log if needed
