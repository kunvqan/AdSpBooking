type GuestChat = {
  id: number
  venueId: number
  venueName: string
  token: string
}
const key = 'adspbooking:guest-chats'
export function guestChats(): GuestChat[] {
  try {
    const rows: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(rows)
      ? rows
          .filter(
            (row): row is GuestChat =>
              row &&
              Number.isSafeInteger(row.id) &&
              row.id > 0 &&
              Number.isSafeInteger(row.venueId) &&
              row.venueId > 0 &&
              typeof row.venueName === 'string' &&
              typeof row.token === 'string' &&
              /^[a-f0-9]{64}$/.test(row.token),
          )
          .slice(0, 20)
      : []
  } catch {
    return []
  }
}
export function saveGuestChat(row: GuestChat) {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify(
        [
          row,
          ...guestChats().filter((item) => item.venueId !== row.venueId),
        ].slice(0, 20),
      ),
    )
    return true
  } catch {
    return false
  }
}
