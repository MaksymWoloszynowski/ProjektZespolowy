import { useEffect, useState, useRef } from "react";
import type { ChatMessage, PlayerId } from "../lobbies/types";
import { socket } from "../socket";
import "./gamePage.css"

type chatboxProps = {
    names: Record<PlayerId, string>
}

export default function Chatbox({names}: chatboxProps) {

    const [messages, setMessages] = useState<ChatMessage[]>([])

    const [message, setMessage] = useState("")

    const chatRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleMessage(m: ChatMessage) {
            setMessages(prev => [...prev, m])
        }
        socket.on("chat:message", handleMessage)

        return () => {
            socket.off("chat:message", handleMessage)
        }
    }, [])

    useEffect(() => {
        chatRef.current?.scrollTo({
        top: chatRef.current.scrollHeight,
        behavior: "smooth"
        });
    }, [messages])

    async function sendMessage() {
        const text = message.trim();

        if (!text) return;

        try {
            const res = await socket.timeout(5000).emitWithAck("chat:send", {
                text
            });

            if (res.ok) {
                setMessage("");
            }
        } catch (error) {
            console.error("Nie udało się wysłać wiadomości:", error);
        }
    }



    return (
        <div id="chatbox">
            <div id="messages" ref={chatRef}>
                {messages.map((m: ChatMessage, id) => (
                    <p key={`message${id}`}><b>{names[m.from]}</b>{"text" in m ? `: ${m.text}` : ` ${m.event}`}</p>    
                ))}
            </div>
            <div>
                <input
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === "Enter") sendMessage();
                    }}
                    placeholder="Write a message..."
                />
                <button onClick={sendMessage}>Send</button>

            </div>
        </div>
    )

}