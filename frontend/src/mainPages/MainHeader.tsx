import { useNavigate } from "react-router"


export default function MainHeader() {

    const nav = useNavigate()

    return (
        <header>
            <h1>Gierowo (name pending)</h1>

            <div>
                <a onClick={() => nav("/")}>Gry</a>
                <a>Ranking</a>
                <a>Profil</a>

            </div>
        </header>
    )
}