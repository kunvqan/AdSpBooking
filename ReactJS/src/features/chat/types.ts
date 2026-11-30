export type Conversation = {
  id: number
  venue: { id: number; name: string }
  customerName: string
  isGuest: boolean
  managerName: string | null
  status: 'WAITING' | 'ACTIVE'
  isManager: boolean
  canClaim: boolean
  canSend: boolean
  updatedAt: string
  accessToken?: string
}

export type ChatMessage = {
  id: number
  senderId: number | null
  side: 'CUSTOMER' | 'MANAGER'
  senderName: string
  text: string
  sentAt: string
  requestKey: string
}

export type MessagePage = {
  conversation: Conversation
  items: ChatMessage[]
  hasMore: boolean
}
export type ConversationList = {
  items: Conversation[]
  page: number
  totalPages: number
  total: number
}
