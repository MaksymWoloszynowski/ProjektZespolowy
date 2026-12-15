import { useNavigate } from "react-router"
import { authClient } from "../authClient"


export default function MainHeader() {

    const nav = useNavigate()
    const { data } = authClient.useSession()

    console.log(data?.user)
    return (
        <header>
            <h1>Gierowo (name pending)</h1>

            <div>
                <a onClick={() => nav("/")}>Games</a>
                <a>Ranking</a>
                {data?.session.token && !data.user.isAnonymous ? <b><p>{data.user.name}</p></b> : <a onClick={() => nav("/login")}>Login</a>}
                {data?.session.token && !data.user.isAnonymous && <a onClick={() => authClient.signOut()}>Logout</a>}
            </div>
        </header>
    )
}