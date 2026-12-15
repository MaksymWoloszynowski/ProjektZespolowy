import { useState } from "react"
import { authClient } from "../authClient"
import { useNavigate } from "react-router"
import "./loginPage.css"

export default function Login() {

    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")

    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    const nav = useNavigate()

    async function handleSubmit(e) {
        e.preventDefault()
        const {data, error} = await authClient.signIn.email({email, password})

        if (error) {
            setErrorMessage(error.message ?? "")
            console.log(error)
            return
        }
        
        nav("/")
    }

    return (
        <>
            <form id="loginForm" onSubmit={handleSubmit}>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="e-mail"></input>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="password"></input>
                {errorMessage && <p className="errorMessage">{errorMessage}</p>}
                <button type="submit">Login</button>
                <a onClick={() => nav("/register")}>Register an account</a>
            </form>
        </>
    )
}