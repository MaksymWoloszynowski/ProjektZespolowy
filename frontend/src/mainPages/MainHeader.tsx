import { useNavigate } from "react-router"
import { authClient } from "../authClient"
import { socket } from "../socket"


export default function MainHeader() {

    const { refetch } = authClient.useSession()

    const nav = useNavigate()
    const { data } = authClient.useSession()

    return (
        <header>
            <h1>Gierowo (name pending)</h1>

            <div>
                <a onClick={() => nav("/")}>Games</a>
                <a>Ranking</a>
                {data?.session.token && !data.user.isAnonymous ? <b><p>{data.user.name}</p></b> : <a onClick={() => nav("/login")}>Login</a>}
                {data?.session.token && !data.user.isAnonymous && <a onClick={async () => {
                    await authClient.signOut()
                    await authClient.signIn.anonymous({
                        query: {}
                    });

                    await refetch()
                    socket.disconnect()
                    socket.connect()
                    nav("/", { replace: true })
                    }}>Logout</a>}
            </div>
        </header>
    )
}