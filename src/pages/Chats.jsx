import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import AppShell from '../components/layout/AppShell'
import Icon from '../components/ui/Icons'
import socket, { connectSocket, disconnectSocket } from '../utils/socket'
import API_BASE_URL, { API_ORIGIN } from '../config/api'
import './Chats.css'

const API = API_BASE_URL
const MAX_FILE_SIZE = 10 * 1024 * 1024

const ACCEPTED_FILES = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
].join(',')

const getChatId = (chat) => chat?._id || chat?.id

const getOtherUser = (chat) => chat?.otherUser || null

const getUserId = (user) => {
  if (!user) return null

  if (typeof user === 'object') {
    const id = user._id || user.id || user.userId
    return id ? String(id) : null
  }

  return String(user)
}

const getFriendUser = (friend) => {
  if (!friend) return null

  return friend.user || friend.friend || friend.friendUser || friend
}

function ChatAvatar({ user, className = '' }) {
  const username = user?.username || 'Unknown User'
  const profilePicture = user?.profilePicture

  return (
    <div className={`chat-avatar ${className}`}>
      {profilePicture && (
        <img
          src={profilePicture}
          alt={`${username}'s profile`}
          onError={(e) => {
            e.currentTarget.style.display = 'none'
            const fallback = e.currentTarget.nextSibling
            if (fallback) fallback.style.display = 'flex'
          }}
        />
      )}

      <span style={{ display: profilePicture ? 'none' : 'flex' }}>
        {username.charAt(0).toUpperCase()}
      </span>
    </div>
  )
}

function Chats({ user: authenticatedUser, onLogout }) {
  const token = sessionStorage.getItem('mindoraToken')

  const [activeTab, setActiveTab] = useState('chats')

  const [chats, setChats] = useState([])
  const [stoppedChats, setStoppedChats] = useState([])
  const [friends, setFriends] = useState([])
  const [receivedRequests, setReceivedRequests] = useState([])
  const [sentRequests, setSentRequests] = useState([])

  const [activeChat, setActiveChat] = useState(null)
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')

  const [searchUsername, setSearchUsername] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)

  const [loading, setLoading] = useState(Boolean(token))
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [requestLoading, setRequestLoading] = useState(false)

  const [selectedFile, setSelectedFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [previewFile, setPreviewFile] = useState(null)

  const [openMessageMenu, setOpenMessageMenu] = useState(null)
  const [messageMenuPosition, setMessageMenuPosition] = useState(null)
  const [deletingMessage, setDeletingMessage] = useState(false)

  const [showChatOptions, setShowChatOptions] = useState(false)
  const [stoppingChat, setStoppingChat] = useState(false)
  const [resumingChatId, setResumingChatId] = useState(null)

  const [friendToRemove, setFriendToRemove] = useState(null)
  const [showRemoveFriendModal, setShowRemoveFriendModal] = useState(false)
  const [removingFriend, setRemovingFriend] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [socketConnected, setSocketConnected] = useState(false)

  const messagesEndRef = useRef(null)
  const activeChatRef = useRef(null)
  const fileInputRef = useRef(null)
  const chatOptionsRef = useRef(null)

  const currentUser = (() => {
    if (authenticatedUser) return authenticatedUser

    try {
      return JSON.parse(sessionStorage.getItem('mindoraUser') || '{}')
    } catch {
      return {}
    }
  })()

  const currentUserId = getUserId(currentUser)

  const request = useCallback(async (url, options = {}) => {
    const response = await fetch(`${API}${url}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${sessionStorage.getItem('mindoraToken')}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    let data = null

    try {
      data = await response.json()
    } catch {
      // Response does not contain valid JSON.
    }

    if (!response.ok) {
      throw new Error(
        data?.message || `Request failed with status ${response.status}`,
      )
    }

    return data
  }, [])

  const addMessage = useCallback((newMessage) => {
    if (!newMessage?._id) return

    setMessages((previous) => {
      const exists = previous.some(
        (item) => String(item._id) === String(newMessage._id),
      )

      if (exists) return previous

      return [...previous, newMessage]
    })
  }, [])

  const loadChats = useCallback(async () => {
    try {
      const data = await request('/chats')
      const chatList = Array.isArray(data) ? data : data.chats || []
      setChats(chatList)
      return chatList
    } catch (err) {
      setError(err.message)
      return []
    }
  }, [request])

  const loadStoppedChats = useCallback(async () => {
    try {
      const data = await request('/chats/stopped')
      const chatList = Array.isArray(data) ? data : data.chats || []
      setStoppedChats(chatList)
      return chatList
    } catch (err) {
      setError(err.message)
      return []
    }
  }, [request])

  const loadFriends = useCallback(async () => {
    try {
      const data = await request('/friends')
      const friendList = Array.isArray(data) ? data : data.friends || []
      setFriends(friendList)
      return friendList
    } catch (err) {
      setError(err.message)
      return []
    }
  }, [request])

  const loadReceivedRequests = useCallback(async () => {
    try {
      const data = await request('/friends/requests/received')
      const requests = Array.isArray(data) ? data : data.requests || []
      setReceivedRequests(requests)
      return requests
    } catch (err) {
      setError(err.message)
      return []
    }
  }, [request])

  const loadSentRequests = useCallback(async () => {
    try {
      const data = await request('/friends/requests/sent')
      const requests = Array.isArray(data) ? data : data.requests || []
      setSentRequests(requests)
      return requests
    } catch (err) {
      setError(err.message)
      return []
    }
  }, [request])

  const loadAllData = useCallback(async () => {
    setLoading(true)

    await Promise.all([
      loadChats(),
      loadStoppedChats(),
      loadFriends(),
      loadReceivedRequests(),
      loadSentRequests(),
    ])

    setLoading(false)
  }, [
    loadChats,
    loadStoppedChats,
    loadFriends,
    loadReceivedRequests,
    loadSentRequests,
  ])

  useEffect(() => {
    if (!sessionStorage.getItem('mindoraToken')) return

    const timer = setTimeout(loadAllData, 0)

    return () => clearTimeout(timer)
  }, [loadAllData])

  useEffect(() => {
    if (!sessionStorage.getItem('mindoraToken')) return

    const handleConnect = () => {
      setSocketConnected(true)

      const currentChat = activeChatRef.current
      const chatId = getChatId(currentChat)

      if (chatId) {
        socket.emit('join_chat', { chatId }, (result) => {
          if (!result?.success) {
            setError(result?.message || 'Unable to join chat.')
          }
        })
      }
    }

    const handleDisconnect = () => {
      setSocketConnected(false)
    }

    const handleReceiveMessage = (newMessage) => {
      const currentChat = activeChatRef.current

      if (
        currentChat &&
        String(newMessage.chatId) === String(getChatId(currentChat))
      ) {
        addMessage(newMessage)
      }

      loadChats()
      loadStoppedChats()
    }

    const handleMessageDeleted = (data) => {
      const currentChat = activeChatRef.current

      if (
        !currentChat ||
        String(data.chatId) !== String(getChatId(currentChat))
      ) {
        loadChats()
        return
      }

      setMessages((previous) => {
        if (data.deleteFor === 'me') {
          const deletedForCurrentUser = data.deletedFor?.some(
            (id) => String(id) === String(currentUserId),
          )

          if (deletedForCurrentUser) {
            return previous.filter(
              (msg) => String(msg._id) !== String(data.messageId),
            )
          }

          return previous
        }

        if (data.deleteFor === 'everyone') {
          return previous.map((msg) => {
            if (String(msg._id) !== String(data.messageId)) return msg

            return {
              ...msg,
              content: '',
              attachment: null,
              isDeletedForEveryone: true,
              deletedAt: data.deletedAt || new Date(),
            }
          })
        }

        return previous
      })

      loadChats()
    }

    const handleChatDeleted = (data) => {
      const currentChat = activeChatRef.current

      if (
        currentChat &&
        String(getChatId(currentChat)) === String(data.chatId)
      ) {
        setActiveChat(null)
        activeChatRef.current = null
        setMessages([])
        setMessage('')
        setSelectedFile(null)
        setOpenMessageMenu(null)
        setMessageMenuPosition(null)
        setShowChatOptions(false)
      }

      loadChats()
      loadStoppedChats()

      if (data.reason === 'friend_removed') loadFriends()
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on('receive_message', handleReceiveMessage)
    socket.on('message_deleted', handleMessageDeleted)
    socket.on('chat_deleted', handleChatDeleted)

    connectSocket()

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off('receive_message', handleReceiveMessage)
      socket.off('message_deleted', handleMessageDeleted)
      socket.off('chat_deleted', handleChatDeleted)

      disconnectSocket()
    }
  }, [
    addMessage,
    loadChats,
    loadStoppedChats,
    loadFriends,
    currentUserId,
  ])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (!openMessageMenu) return

    const closeMenu = () => {
      setOpenMessageMenu(null)
      setMessageMenuPosition(null)
    }

    window.addEventListener('resize', closeMenu)
    window.addEventListener('scroll', closeMenu, true)

    return () => {
      window.removeEventListener('resize', closeMenu)
      window.removeEventListener('scroll', closeMenu, true)
    }
  }, [openMessageMenu])

  useEffect(() => {
    if (!showChatOptions) return

    const handleOutsideClick = (event) => {
      if (
        chatOptionsRef.current &&
        !chatOptionsRef.current.contains(event.target)
      ) {
        setShowChatOptions(false)
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') setShowChatOptions(false)
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [showChatOptions])

  useEffect(() => {
    if (!showRemoveFriendModal) return

    const handleEscape = (event) => {
      if (event.key === 'Escape' && !removingFriend) {
        setShowRemoveFriendModal(false)
        setFriendToRemove(null)
      }
    }

    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('keydown', handleEscape)
    }
  }, [showRemoveFriendModal, removingFriend])

  useEffect(() => {
    return () => {
      if (previewFile?.url) URL.revokeObjectURL(previewFile.url)
    }
  }, [previewFile])

  const sendFriendRequest = async (user) => {
    try {
      setRequestLoading(true)
      setError('')
      setSuccess('')

      const userId = getUserId(user)

      if (!userId) throw new Error('Invalid user.')

      const data = await request(`/friends/request/${userId}`, {
        method: 'POST',
      })

      setSuccess(data.message || 'Friend request sent.')

      await Promise.all([loadSentRequests(), loadReceivedRequests()])
    } catch (err) {
      setError(err.message)
    } finally {
      setRequestLoading(false)
    }
  }

  const acceptRequest = async (requestId) => {
    try {
      setRequestLoading(true)
      setError('')
      setSuccess('')

      const data = await request(`/friends/requests/${requestId}/accept`, {
        method: 'PATCH',
      })

      setSuccess(data.message || 'Friend request accepted.')

      await Promise.all([
        loadReceivedRequests(),
        loadSentRequests(),
        loadFriends(),
        loadChats(),
      ])
    } catch (err) {
      setError(err.message)
    } finally {
      setRequestLoading(false)
    }
  }

  const rejectRequest = async (requestId) => {
    try {
      setRequestLoading(true)
      setError('')
      setSuccess('')

      const data = await request(`/friends/requests/${requestId}/reject`, {
        method: 'PATCH',
      })

      setSuccess(data.message || 'Friend request rejected.')

      await loadReceivedRequests()
    } catch (err) {
      setError(err.message)
    } finally {
      setRequestLoading(false)
    }
  }

  const searchUsers = async (e) => {
    e.preventDefault()

    const query = searchUsername.trim()

    if (!query) {
      setSearchResults([])
      return
    }

    try {
      setSearching(true)
      setError('')
      setSuccess('')
      setSearchResults([])

      const data = await request(
        `/friends/search?username=${encodeURIComponent(query)}`,
      )

      const results = Array.isArray(data) ? data : data.users || []

      const filteredResults = results.filter(
        (user) => getUserId(user) !== currentUserId,
      )

      setSearchResults(filteredResults)

      if (filteredResults.length === 0) setSuccess('No users found.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSearching(false)
    }
  }

  const getUserStatus = (userId) => {
    const id = String(userId)

    const isFriend = friends.some((friend) => {
      return getUserId(getFriendUser(friend)) === id
    })

    if (isFriend) return 'friend'

    const isSent = sentRequests.some((item) => {
      return getUserId(item.recipient) === id
    })

    if (isSent) return 'sent'

    const isReceived = receivedRequests.some((item) => {
      return getUserId(item.sender) === id
    })

    if (isReceived) return 'received'

    return 'none'
  }

  const closeSearchResults = () => {
    setSearchResults([])
    setSearchUsername('')
    setError('')
    setSuccess('')
  }

  const openChat = async (chat) => {
    try {
      setError('')
      setSuccess('')
      setMessagesLoading(true)
      setOpenMessageMenu(null)
      setMessageMenuPosition(null)
      setShowChatOptions(false)

      const chatId = getChatId(chat)

      if (!chatId) throw new Error('Invalid conversation.')

      const previousChatId = getChatId(activeChatRef.current)

      if (previousChatId && String(previousChatId) !== String(chatId)) {
        socket.emit('leave_chat', { chatId: previousChatId })
      }

      setActiveChat(chat)
      activeChatRef.current = chat
      setMessages([])
      setSelectedFile(null)

      const data = await request(`/chats/${chatId}`)
      const chatData = data.chat || data

      const updatedChat = {
        ...chat,
        ...chatData,
        otherUser: chatData.otherUser || chat.otherUser,
      }

      setActiveChat(updatedChat)
      activeChatRef.current = updatedChat
      setMessages(chatData.messages || [])

      if (socket.connected) {
        socket.emit('join_chat', { chatId }, (result) => {
          if (!result?.success) {
            setError(result?.message || 'Unable to join chat.')
          }
        })
      }

      await request(`/chats/${chatId}/read`, { method: 'PATCH' })
      await loadChats()
    } catch (err) {
      setError(err.message)
      setActiveChat(null)
      activeChatRef.current = null
      setMessages([])
    } finally {
      setMessagesLoading(false)
    }
  }

  const startChat = async (user) => {
    try {
      setError('')
      setSuccess('')

      const userId = getUserId(user)

      if (!userId) throw new Error('Invalid user.')

      closeSearchResults()

      const data = await request(`/chats/${userId}`, { method: 'POST' })
      const newChat = data.chat || data
      const updatedChats = await loadChats()

      const existingChat = updatedChats.find(
        (chat) => String(getChatId(chat)) === String(getChatId(newChat)),
      )

      await openChat(existingChat || newChat)
    } catch (err) {
      setError(err.message)
    }
  }

  const stopChat = async () => {
    if (!activeChat || stoppingChat) return

    const chatId = getChatId(activeChat)

    if (!chatId) {
      setError('Invalid conversation.')
      return
    }

    try {
      setStoppingChat(true)
      setError('')
      setSuccess('')
      setShowChatOptions(false)

      await request(`/chats/${chatId}/stop`, { method: 'PATCH' })

      socket.emit('leave_chat', { chatId })

      setActiveChat(null)
      activeChatRef.current = null
      setMessages([])
      setMessage('')
      setSelectedFile(null)
      setOpenMessageMenu(null)
      setMessageMenuPosition(null)

      await Promise.all([loadChats(), loadStoppedChats()])

      setSuccess('Chat stopped. You can resume it anytime.')
    } catch (err) {
      setError(err.message)
    } finally {
      setStoppingChat(false)
    }
  }

  const resumeChat = async (chat) => {
    const chatId = getChatId(chat)

    if (!chatId || resumingChatId !== null) return

    try {
      setResumingChatId(String(chatId))
      setError('')
      setSuccess('')

      await request(`/chats/${chatId}/resume`, { method: 'PATCH' })

      const [updatedChats] = await Promise.all([
        loadChats(),
        loadStoppedChats(),
      ])

      setSuccess('Chat resumed successfully.')

      const resumedChat = updatedChats.find(
        (item) => String(getChatId(item)) === String(chatId),
      )

      await openChat(resumedChat || chat)
    } catch (err) {
      setError(err.message)
    } finally {
      setResumingChatId(null)
    }
  }

  const openRemoveFriendModal = (chat) => {
    if (!chat || removingFriend) return

    setFriendToRemove(chat)
    setShowRemoveFriendModal(true)
    setShowChatOptions(false)
    setError('')
    setSuccess('')
  }

  const cancelRemoveFriend = () => {
    if (removingFriend) return

    setShowRemoveFriendModal(false)
    setFriendToRemove(null)
  }

  const removeFriend = async () => {
    if (!friendToRemove || removingFriend) return

    const chatId = getChatId(friendToRemove)

    if (!chatId) {
      setError('Unable to identify this conversation.')
      return
    }

    const friendId = getUserId(getOtherUser(friendToRemove))

    try {
      setRemovingFriend(true)
      setError('')
      setSuccess('')

      await request(`/chats/${chatId}/remove-friend`, {
        method: 'DELETE',
      })

      socket.emit('leave_chat', { chatId })

      if (
        activeChatRef.current &&
        String(getChatId(activeChatRef.current)) === String(chatId)
      ) {
        setActiveChat(null)
        activeChatRef.current = null
        setMessages([])
        setMessage('')
        setSelectedFile(null)
        setOpenMessageMenu(null)
        setMessageMenuPosition(null)
      }

      setChats((previous) =>
        previous.filter((chat) => String(getChatId(chat)) !== String(chatId)),
      )

      setStoppedChats((previous) =>
        previous.filter((chat) => String(getChatId(chat)) !== String(chatId)),
      )

      if (friendId) {
        setFriends((previous) =>
          previous.filter(
            (friend) => getUserId(getFriendUser(friend)) !== friendId,
          ),
        )
      }

      setShowRemoveFriendModal(false)
      setFriendToRemove(null)
      setShowChatOptions(false)

      await Promise.all([loadChats(), loadStoppedChats(), loadFriends()])

      setSuccess('Friend removed and conversation deleted.')
    } catch (err) {
      setError(err.message)
    } finally {
      setRemovingFriend(false)
    }
  }

  const sendMessage = (e) => {
    e.preventDefault()

    if (!message.trim() || !activeChat || sending) return

    if (!socket.connected) {
      setError('Connection lost. Please wait for reconnection.')
      return
    }

    const chatId = getChatId(activeChat)
    const content = message.trim()

    setSending(true)
    setError('')

    socket.emit('send_message', { chatId, content }, (result) => {
      setSending(false)

      if (!result?.success) {
        setError(result?.message || 'Message could not be sent.')
        return
      }

      if (result.data) addMessage(result.data)

      setMessage('')
      loadChats()
    })
  }

  // Corrected positioning: own-message menus prefer the right side.
  const toggleMessageMenu = (event, messageId, isOwnMessage) => {
    if (openMessageMenu === messageId) {
      setOpenMessageMenu(null)
      setMessageMenuPosition(null)
      return
    }

    const buttonRect = event.currentTarget.getBoundingClientRect()
    const conversation = document.querySelector('.chat-conversation')

    if (!conversation) return

    const panelRect = conversation.getBoundingClientRect()

    const menuWidth = 185
    const menuHeight = isOwnMessage ? 90 : 48
    const gap = 8
    const padding = 10

    const minLeft = Math.max(8, panelRect.left + padding)
    const maxLeft = Math.min(
      window.innerWidth - menuWidth - 8,
      panelRect.right - menuWidth - padding,
    )

    const rightPosition = buttonRect.right + gap
    const leftPosition = buttonRect.left - menuWidth - gap

    let left

    if (isOwnMessage) {
      // Own message: open to the right whenever there is enough room.
      left =
        rightPosition + menuWidth <= panelRect.right - padding
          ? rightPosition
          : leftPosition
    } else {
      // Received message: open to the left whenever possible.
      left =
        leftPosition >= panelRect.left + padding
          ? leftPosition
          : rightPosition
    }

    left = Math.max(minLeft, Math.min(left, maxLeft))

    const minTop = Math.max(8, panelRect.top + padding)
    const maxTop = Math.min(
      window.innerHeight - menuHeight - 8,
      panelRect.bottom - menuHeight - padding,
    )

    let top = buttonRect.top - menuHeight - gap

    if (top < minTop) {
      top = buttonRect.bottom + gap
    }

    top = Math.max(minTop, Math.min(top, maxTop))

    setMessageMenuPosition({ top, left })
    setOpenMessageMenu(messageId)
  }

  const deleteMessage = async (msg, deleteFor) => {
    if (!activeChat || deletingMessage) return

    const chatId = getChatId(activeChat)

    if (!chatId || !msg?._id) return

    const confirmation =
      deleteFor === 'everyone'
        ? 'Are you sure you want to delete this message for everyone?'
        : 'Are you sure you want to delete this message for yourself?'

    if (!window.confirm(confirmation)) return

    try {
      setDeletingMessage(true)
      setError('')
      setSuccess('')
      setOpenMessageMenu(null)
      setMessageMenuPosition(null)

      const data = await request(`/chats/${chatId}/messages/${msg._id}`, {
        method: 'DELETE',
        body: JSON.stringify({ deleteFor }),
      })

      if (deleteFor === 'me') {
        setMessages((previous) =>
          previous.filter((item) => String(item._id) !== String(msg._id)),
        )
      } else {
        setMessages((previous) =>
          previous.map((item) => {
            if (String(item._id) !== String(msg._id)) return item

            return {
              ...item,
              content: '',
              attachment: null,
              isDeletedForEveryone: true,
              deletedAt: data.deletedAt || new Date(),
            }
          }),
        )
      }

      setSuccess(data.message || 'Message deleted successfully.')
      await loadChats()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeletingMessage(false)
    }
  }

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]

    if (!file) return

    setError('')
    setSuccess('')

    if (file.size > MAX_FILE_SIZE) {
      setError('File size cannot exceed 10 MB.')
      e.target.value = ''
      return
    }

    setSelectedFile(file)
  }

  const removeSelectedFile = () => {
    setSelectedFile(null)

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const uploadAttachment = async () => {
    if (!selectedFile || !activeChat || uploading) return

    const chatId = getChatId(activeChat)

    if (!chatId) {
      setError('Invalid conversation.')
      return
    }

    try {
      setUploading(true)
      setError('')
      setSuccess('')

      const formData = new FormData()
      formData.append('file', selectedFile)

      const response = await fetch(
        `${API}/chats/${chatId}/messages/attachment`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem('mindoraToken')}`,
          },
          body: formData,
        },
      )

      let data = {}

      try {
        data = await response.json()
      } catch {
        data = {}
      }

      if (response.status === 401) {
        throw new Error(
          'Your authentication token is invalid or expired. Please log in again.',
        )
      }

      if (!response.ok) {
        throw new Error(data.message || 'File upload failed.')
      }

      if (data.newMessage) addMessage(data.newMessage)

      setSelectedFile(null)

      if (fileInputRef.current) fileInputRef.current.value = ''

      setSuccess('File sent successfully.')
      await loadChats()
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const getFileBlob = async (url) => {
    const fileUrl = url.startsWith('http') || url.startsWith('data:')
    ? url : `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`

    const response = await fetch(fileUrl, {
    headers: {
      Authorization: `Bearer ${sessionStorage.getItem('mindoraToken')}`,
    },
    })

    if (response.status === 401) {
      throw new Error(
        'Your authentication token is invalid or expired. Please log in again.',
      )
    }

    if (!response.ok) {
      let message = 'Unable to access this file.'

      try {
        const data = await response.json()
        message = data.message || message
      } catch {
        // Keep default error message.
      }

      throw new Error(message)
    }

    return response.blob()
  }

  const previewAttachment = async (attachment) => {
    try {
      setError('')

      if (!attachment?.previewUrl) {
        throw new Error('Preview is unavailable.')
      }

      const blob = await getFileBlob(attachment.previewUrl)
      const url = URL.createObjectURL(blob)

      setPreviewFile({
        name: attachment.originalName,
        type: attachment.mimeType,
        url,
      })
    } catch (err) {
      setError(err.message)
    }
  }

  const closePreview = () => setPreviewFile(null)

  const downloadAttachment = async (attachment) => {
    try {
      setError('')

      if (!attachment?.downloadUrl) {
        throw new Error('Download is unavailable.')
      }

      const blob = await getFileBlob(attachment.downloadUrl)
      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = url
      link.download = attachment.originalName || 'attachment'

      document.body.appendChild(link)
      link.click()
      link.remove()

      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setError(err.message)
    }
  }

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 KB'

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  const getFileIconName = (mimeType) => {
    if (mimeType?.startsWith('image/')) return 'image'
    if (mimeType?.includes('presentation')) return 'layers'
    return 'file'
  }

  const formatTime = (date) => {
    if (!date) return ''

    return new Date(date).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const handleBackToList = () => {
    const currentId = getChatId(activeChatRef.current)

    if (currentId) socket.emit('leave_chat', { chatId: currentId })

    setActiveChat(null)
    activeChatRef.current = null
    setShowChatOptions(false)
    setOpenMessageMenu(null)
    setMessageMenuPosition(null)
  }

  const otherUser = getOtherUser(activeChat)

  const friendsWithoutChat = friends
    .map(getFriendUser)
    .filter(Boolean)
    .filter((friend) => {
      const friendId = getUserId(friend)

      const hasActiveChat = chats.some(
        (chat) => getUserId(getOtherUser(chat)) === friendId,
      )

      const hasStoppedChat = stoppedChats.some(
        (chat) => getUserId(getOtherUser(chat)) === friendId,
      )

      return friendId && !hasActiveChat && !hasStoppedChat
    })

  return (
    <AppShell
      activePage="chats"
      user={currentUser}
      onLogout={onLogout}
      fixedHeight
      className="mindora-chats-page"
    >
      <div className="mindora-chats-main">
        <div
          className={`chats-container ${
            activeChat ? 'has-active-chat' : ''
          }`}
        >
          <aside className="chats-sidebar">
            <div className="chats-sidebar-top">
              <div className="chats-heading">
                <h1>Messages</h1>
                <span
                  className={socketConnected ? 'online-dot' : 'offline-dot'}
                >
                  {socketConnected ? 'Live' : 'Connecting'}
                </span>
              </div>

              <div className="chat-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'chats'}
                  className={activeTab === 'chats' ? 'active' : ''}
                  onClick={() => setActiveTab('chats')}
                >
                  Chats
                  <span>{chats.length + friendsWithoutChat.length}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'requests'}
                  className={activeTab === 'requests' ? 'active' : ''}
                  onClick={() => setActiveTab('requests')}
                >
                  Requests
                  <span>{receivedRequests.length}</span>
                </button>
              </div>
            </div>

            <form className="chat-search-form" onSubmit={searchUsers}>
              <input
                type="text"
                placeholder="Search students by username..."
                value={searchUsername}
                onChange={(e) => setSearchUsername(e.target.value)}
              />

              <button type="submit" disabled={searching}>
                {searching ? '...' : 'Search'}
              </button>
            </form>

            {searchResults.length > 0 && (
              <div className="chat-search-results">
                <div className="search-results-header">
                  <h3>Search Results</h3>

                  <button
                    type="button"
                    className="close-search-results"
                    onClick={closeSearchResults}
                    title="Close search results"
                    aria-label="Close search results"
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>

                {searchResults.map((user) => {
                  const status = getUserStatus(getUserId(user))

                  return (
                    <div className="chat-user-result" key={getUserId(user)}>
                      <ChatAvatar user={user} />

                      <div className="chat-user-info">
                        <strong>{user.username}</strong>
                        <small>{user.bio || 'Mindora student'}</small>
                      </div>

                      {status === 'friend' ? (
                        <button type="button" onClick={() => startChat(user)}>
                          Chat
                        </button>
                      ) : status === 'sent' ? (
                        <button type="button" disabled>
                          Requested
                        </button>
                      ) : status === 'received' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('requests')
                            closeSearchResults()
                          }}
                        >
                          Check Requests
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={requestLoading}
                          onClick={() => sendFriendRequest(user)}
                        >
                          Add Friend
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            <div className="chat-tab-content">
              {activeTab === 'chats' ? (
                <div className="chat-list">
                  {loading ? (
                    <p className="chat-empty">Loading chats...</p>
                  ) : chats.length === 0 &&
                    friendsWithoutChat.length === 0 &&
                    stoppedChats.length === 0 ? (
                    <p className="chat-empty">
                      No chats yet. Search for students above to connect.
                    </p>
                  ) : (
                    <>
                      {chats.map((chat) => {
                        const user = getOtherUser(chat)

                        return (
                          <button
                            type="button"
                            className={`chat-list-item ${
                              String(getChatId(activeChat)) ===
                              String(getChatId(chat))
                                ? 'active'
                                : ''
                            }`}
                            key={getChatId(chat)}
                            onClick={() => openChat(chat)}
                          >
                            <ChatAvatar user={user} />

                            <div className="chat-list-details">
                              <strong>
                                {user?.username || 'Unknown User'}
                              </strong>

                              <p>
                                {chat.lastMessage || 'Start a conversation'}
                              </p>
                            </div>

                            <span className="chat-list-time">
                              {formatTime(chat.lastMessageAt)}
                            </span>
                          </button>
                        )
                      })}

                      {friendsWithoutChat.map((friend) => (
                        <button
                          type="button"
                          className="chat-list-item"
                          key={getUserId(friend)}
                          onClick={() => startChat(friend)}
                        >
                          <ChatAvatar user={friend} />

                          <div className="chat-list-details">
                            <strong>
                              {friend.username || 'Unknown User'}
                            </strong>
                            <p>Start a conversation</p>
                          </div>
                        </button>
                      ))}

                      {stoppedChats.length > 0 && (
                        <div className="stopped-chats-section">
                          <div className="stopped-chats-heading">
                            <h3>Stopped Chats</h3>
                            <span>{stoppedChats.length}</span>
                          </div>

                          {stoppedChats.map((chat) => {
                            const user = getOtherUser(chat)
                            const chatId = getChatId(chat)

                            return (
                              <div className="stopped-chat-item" key={chatId}>
                                <ChatAvatar user={user} />

                                <div className="stopped-chat-details">
                                  <strong>
                                    {user?.username || 'Unknown User'}
                                  </strong>
                                  <p>
                                    {chat.lastMessage || 'No messages yet'}
                                  </p>
                                  <small>Conversation stopped</small>
                                </div>

                                <div className="stopped-chat-actions">
                                  <button
                                    type="button"
                                    className="resume-chat-btn"
                                    disabled={
                                      resumingChatId !== null || removingFriend
                                    }
                                    onClick={() => resumeChat(chat)}
                                  >
                                    {resumingChatId === String(chatId)
                                      ? 'Resuming...'
                                      : 'Resume'}
                                  </button>

                                  <button
                                    type="button"
                                    className="remove-friend-btn"
                                    disabled={removingFriend}
                                    onClick={() => openRemoveFriendModal(chat)}
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="requests-list">
                  {receivedRequests.length === 0 &&
                    sentRequests.length === 0 && (
                      <p className="chat-empty">No pending requests.</p>
                    )}

                  {receivedRequests.length > 0 && (
                    <>
                      <p className="request-group-title">Received</p>

                      {receivedRequests.map((item) => (
                        <div className="friend-request-item" key={item._id}>
                          <ChatAvatar user={item.sender} />

                          <div className="friend-request-info">
                            <strong>
                              {item.sender?.username || 'Unknown User'}
                            </strong>
                            <small>Wants to connect</small>

                            <div className="friend-request-actions">
                              <button
                                type="button"
                                className="accept-request-btn"
                                disabled={requestLoading}
                                onClick={() => acceptRequest(item._id)}
                              >
                                Accept
                              </button>

                              <button
                                type="button"
                                className="reject-request-btn"
                                disabled={requestLoading}
                                onClick={() => rejectRequest(item._id)}
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  {sentRequests.length > 0 && (
                    <>
                      <p className="request-group-title">Sent</p>

                      {sentRequests.map((item) => (
                        <div className="friend-request-item" key={item._id}>
                          <ChatAvatar user={item.recipient} />

                          <div className="friend-request-info">
                            <strong>
                              {item.recipient?.username || 'Unknown User'}
                            </strong>
                            <small>Request pending</small>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </aside>

          <section className="chat-conversation">
            {!activeChat ? (
              <div className="chat-welcome">
                <div className="chat-welcome-icon">
                  <Icon name="chats" size={28} />
                </div>

                <h2>Your Study Conversations</h2>

                <p>
                  Select a conversation or start chatting with one of your
                  accepted friends.
                </p>
              </div>
            ) : (
              <>
                <div className="conversation-header">
                  <button
                    type="button"
                    className="chat-mobile-back"
                    onClick={handleBackToList}
                    aria-label="Back to conversations"
                  >
                    <Icon name="arrow-left" size={18} />
                  </button>

                  <ChatAvatar
                    user={otherUser}
                    className="conversation-avatar"
                  />

                  <div className="conversation-user-info">
                    <h2>{otherUser?.username || 'Conversation'}</h2>
                    <p>Friend</p>
                  </div>

                  <div className="conversation-options" ref={chatOptionsRef}>
                    <button
                      type="button"
                      className="conversation-options-trigger"
                      title="Conversation options"
                      aria-label="Conversation options"
                      aria-expanded={showChatOptions}
                      onClick={() =>
                        setShowChatOptions((previous) => !previous)
                      }
                    >
                      <Icon name="more" size={18} />
                    </button>

                    {showChatOptions && (
                      <div className="conversation-options-menu">
                        <button
                          type="button"
                          className="stop-chat-option"
                          disabled={stoppingChat || removingFriend}
                          onClick={stopChat}
                        >
                          {stoppingChat ? 'Stopping...' : 'Stop Chat'}
                        </button>

                        <button
                          type="button"
                          className="remove-friend-option"
                          disabled={stoppingChat || removingFriend}
                          onClick={() => openRemoveFriendModal(activeChat)}
                        >
                          Remove Friend
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="messages-container">
                  {messagesLoading ? (
                    <p className="chat-empty">Loading messages...</p>
                  ) : messages.length === 0 ? (
                    <div className="chat-empty">
                      <h3>No messages yet</h3>
                      <p>Say hello and start your conversation!</p>
                    </div>
                  ) : (
                    messages.map((msg, index) => {
                      const senderId = getUserId(msg.sender)

                      const isOwnMessage = Boolean(
                        currentUserId &&
                          senderId &&
                          senderId === currentUserId,
                      )

                      const messageUser = isOwnMessage
                        ? currentUser
                        : typeof msg.sender === 'object'
                          ? msg.sender
                          : otherUser

                      const isDeleted = msg.isDeletedForEveryone

                      return (
                        <div
                          className={`message-row ${
                            isOwnMessage ? 'own-message' : 'received-message'
                          }`}
                          key={msg._id || index}
                        >
                          {!isOwnMessage && (
                            <ChatAvatar
                              user={messageUser}
                              className="message-avatar"
                            />
                          )}

                          <div className="message-bubble">
                            {isDeleted ? (
                              <p className="deleted-message-text">
                                This message was deleted.
                              </p>
                            ) : (
                              <>
                                {msg.content && <p>{msg.content}</p>}

                                {msg.attachment?.originalName && (
                                  <div className="message-attachment">
                                    <div className="attachment-details">
                                      <span className="attachment-icon">
                                        <Icon
                                          name={getFileIconName(
                                            msg.attachment.mimeType,
                                          )}
                                          size={20}
                                        />
                                      </span>

                                      <div className="attachment-info">
                                        <strong>
                                          {msg.attachment.originalName}
                                        </strong>
                                        <small>
                                          {formatFileSize(msg.attachment.size)}
                                        </small>
                                      </div>
                                    </div>

                                    <div className="attachment-actions">
                                      {(msg.attachment.mimeType?.startsWith(
                                        'image/',
                                      ) ||
                                        msg.attachment.mimeType ===
                                          'application/pdf') && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            previewAttachment(msg.attachment)
                                          }
                                        >
                                          Preview
                                        </button>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() =>
                                          downloadAttachment(msg.attachment)
                                        }
                                      >
                                        Download
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </>
                            )}

                            <div className="message-footer">
                              <span className="message-time">
                                {formatTime(msg.createdAt || msg.timestamp)}
                              </span>

                              {!isDeleted && (
                                <div className="message-menu-wrapper">
                                  <button
                                    type="button"
                                    className="message-menu-trigger"
                                    title="Message options"
                                    aria-label="Message options"
                                    disabled={deletingMessage}
                                    onClick={(e) =>
                                      toggleMessageMenu(
                                        e,
                                        msg._id,
                                        isOwnMessage,
                                      )
                                    }
                                  >
                                    <Icon name="more" size={14} />
                                  </button>

                                  {openMessageMenu === msg._id &&
                                    messageMenuPosition &&
                                    createPortal(
                                      <div
                                        className="message-options-menu"
                                        style={{
                                          position: 'fixed',
                                          top: `${messageMenuPosition.top}px`,
                                          left: `${messageMenuPosition.left}px`,
                                          zIndex: 30000,
                                        }}
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <button
                                          type="button"
                                          disabled={deletingMessage}
                                          onClick={() =>
                                            deleteMessage(msg, 'me')
                                          }
                                        >
                                          Delete for Me
                                        </button>

                                        {isOwnMessage && (
                                          <button
                                            type="button"
                                            className="delete-everyone-option"
                                            disabled={deletingMessage}
                                            onClick={() =>
                                              deleteMessage(msg, 'everyone')
                                            }
                                          >
                                            Delete for Everyone
                                          </button>
                                        )}
                                      </div>,
                                      document.body,
                                    )}
                                </div>
                              )}
                            </div>
                          </div>

                          {isOwnMessage && (
                            <ChatAvatar
                              user={messageUser}
                              className="message-avatar"
                            />
                          )}
                        </div>
                      )
                    })
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {selectedFile && (
                  <div className="selected-file-preview">
                    <div>
                      <strong>{selectedFile.name}</strong>
                      <small>{formatFileSize(selectedFile.size)}</small>
                    </div>

                    <button
                      type="button"
                      disabled={uploading}
                      onClick={removeSelectedFile}
                      aria-label="Remove file"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                )}

                <form
                  className="message-input-form"
                  onSubmit={(e) => {
                    e.preventDefault()

                    if (selectedFile) {
                      uploadAttachment()
                    } else {
                      sendMessage(e)
                    }
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_FILES}
                    onChange={handleFileSelect}
                    hidden
                  />

                  <button
                    type="button"
                    className="chat-attachment-btn"
                    title="Attach a file"
                    aria-label="Attach a file"
                    disabled={uploading || sending}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Icon name="paperclip" size={17} />
                  </button>

                  <input
                    type="text"
                    placeholder="Write a message..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={5000}
                    disabled={uploading}
                  />

                  <button
                    type="submit"
                    disabled={
                      (!message.trim() && !selectedFile) ||
                      sending ||
                      uploading ||
                      (!socketConnected && !selectedFile)
                    }
                  >
                    <Icon name="send" size={15} />
                    <span>
                      {uploading
                        ? 'Uploading...'
                        : sending
                          ? 'Sending...'
                          : selectedFile
                            ? 'Send File'
                            : 'Send'}
                    </span>
                  </button>
                </form>
              </>
            )}
          </section>
        </div>

        {showRemoveFriendModal && friendToRemove && (
          <div
            className="ui-modal-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !removingFriend) {
                cancelRemoveFriend()
              }
            }}
          >
            <div
              className="ui-modal remove-friend-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="remove-friend-title"
              aria-describedby="remove-friend-description"
            >
              <div className="remove-friend-modal-icon">
                <Icon name="alert" size={24} />
              </div>

              <h2 id="remove-friend-title">Remove Friend?</h2>

              <p id="remove-friend-description">
                Are you sure you want to remove{' '}
                <strong>
                  {getOtherUser(friendToRemove)?.username || 'this friend'}
                </strong>
                ?
              </p>

              <div className="remove-friend-warning">
                <strong>This action cannot be undone.</strong>
                <ul>
                  <li>Your friendship will be removed.</li>
                  <li>
                    The entire conversation history will be permanently deleted.
                  </li>
                  <li>
                    All messages and shared files in this conversation will be
                    deleted.
                  </li>
                </ul>
              </div>

              <div className="remove-friend-modal-actions">
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  disabled={removingFriend}
                  onClick={cancelRemoveFriend}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="ui-btn ui-btn-danger"
                  disabled={removingFriend}
                  onClick={removeFriend}
                >
                  {removingFriend ? 'Removing...' : 'Remove Friend'}
                </button>
              </div>
            </div>
          </div>
        )}

        {previewFile && (
          <div className="ui-modal-overlay" onClick={closePreview}>
            <div
              className="ui-modal attachment-preview-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="attachment-preview-header">
                <strong>{previewFile.name}</strong>

                <button
                  type="button"
                  className="ui-icon-btn"
                  onClick={closePreview}
                  aria-label="Close preview"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>

              <div className="attachment-preview-content">
                {previewFile.type?.startsWith('image/') ? (
                  <img src={previewFile.url} alt={previewFile.name} />
                ) : previewFile.type === 'application/pdf' ? (
                  <iframe src={previewFile.url} title={previewFile.name} />
                ) : null}
              </div>
            </div>
          </div>
        )}

        {(error || success || !token) && (
          <div
            className={`chats-error ${
              success && !error ? 'chats-success' : ''
            }`}
            role="alert"
          >
            <span>
              {error || success || 'Please log in to use Mindora Chats.'}
            </span>

            <button
              type="button"
              onClick={() => {
                setError('')
                setSuccess('')
              }}
              aria-label="Dismiss"
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        )}
      </div>
    </AppShell>
  )
}

export default Chats