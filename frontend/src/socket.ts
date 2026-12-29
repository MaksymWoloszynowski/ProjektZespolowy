import { io } from "socket.io-client";

export const socket = io("http://localhost:3000", {
  withCredentials: true,
  autoConnect: false
});


socket.on('connect', () => {
  console.log('Połączono z backendem!', socket.id)
})

socket.on('connect_error', (error) => {
  console.error('Błąd połączenia:', error.message)
})
