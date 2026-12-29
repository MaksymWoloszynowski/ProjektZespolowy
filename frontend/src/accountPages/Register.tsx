import { useState, type SubmitEvent } from "react"
import { authClient } from "../authClient"
import { useNavigate } from "react-router"
import "./loginPage.css"
import { socket } from "../socket"

export default function Register() {

    const { refetch } = authClient.useSession()

    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")

    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    const nav = useNavigate()

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        const {error} = await authClient.signUp.email({email, password, name})
        
        if (error) {
            setErrorMessage(error.message ?? "")
            console.log(error)
            return
        }

        await refetch()
        
        socket.disconnect()
        socket.connect()
        
        nav("/")
    }

    return (
        <>
            <form id="loginForm" onSubmit={handleSubmit}>
                <h1>Register</h1>
                <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="name"></input>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="e-mail"></input>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="password"></input>
                {errorMessage && <p className="errorMessage">{errorMessage}</p>}
                <button type="submit">Register</button>
                <a onClick={() => nav("/login")}>Already have an account?</a>
            </form>
        </>
    )
}