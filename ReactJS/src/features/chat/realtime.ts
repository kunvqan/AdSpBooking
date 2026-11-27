import { io } from 'socket.io-client'
import { API_URL } from '../../lib/api'

export function chatSocket(
  auth: { conversationId: number; accessToken?: string } | { venueId: number },
) {
  const base = new URL(API_URL, window.location.origin)
  return io(`${base.origin}/support`, {
    path: base.pathname.replace(/\/$/, '') + '/booking-chat/socket.io',
    transports: ['websocket'],
    auth,
    autoConnect: false,
  })
}
