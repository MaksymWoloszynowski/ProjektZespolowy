import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import MainSite from './mainPages/MainSite.tsx'
import { BrowserRouter, Routes, Route } from 'react-router'
import CheckersSite from './games/checkers/CheckersSite.tsx'
import { authClient } from './authClient.ts'
import LobbiesSite from "./lobbies/LobbiesSite.tsx"
import { socket } from './socket.ts'
import Login from './accountPages/Login.tsx'
import Register from './accountPages/Register.tsx'


const session = await authClient.getSession({
  query: {}
})

if (!session.data) {
  await authClient.signIn.anonymous({
    query: {}
  })
}

socket.connect()


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path='/' element={<MainSite />} />
        <Route path='/login' element={<Login />} />
        <Route path='/register' element={<Register />} />
        <Route path='/lobbies/:gameId' element={<LobbiesSite />} />
        <Route path='/checkers/:id' element={<CheckersSite />} />

      </Routes>
    </BrowserRouter>
  </StrictMode>
)
