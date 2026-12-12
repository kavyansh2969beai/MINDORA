import { io } from 'socket.io-client'
import { SOCKET_URL } from '../config/api'

const token = () => sessionStorage.getItem('mindoraToken')

const socket = io(SOCKET_URL, {
  autoConnect: false,
  auth: {
    token: token(),
  },
})

export const connectSocket = () => {
  const currentToken = token()

  if (!currentToken) {
    console.error('Authentication token not found.')
    return
  }

  socket.auth = {
    token: currentToken,
  }

  if (!socket.connected) {
    socket.connect()
  }
}

export const disconnectSocket = () => {
  if (socket.connected) {
    socket.disconnect()
  }
}

export default socket