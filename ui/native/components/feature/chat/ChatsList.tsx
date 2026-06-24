import { useIsFocused, useNavigation } from '@react-navigation/native'
import { Image, Text, Theme, useTheme } from '@rneui/themed'
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
    Dimensions,
    FlatList,
    ListRenderItem,
    StyleSheet,
    Vibration,
    View,
    ViewToken,
} from 'react-native'

import { ErrorBoundary } from '@fedi/common/components/ErrorBoundary'
import { useFedimint } from '@fedi/common/hooks/fedimint'
import { useVisibleRoomIdsSubscription } from '@fedi/common/hooks/matrix'
import {
    previewAllDefaultChats,
    refetchMatrixRoomList,
    selectFavoriteRoomIds,
    selectMatrixChatsList,
} from '@fedi/common/redux'
import { ChatType, MatrixRoom } from '@fedi/common/types'
import {
    areChatListRoomsEqual,
    shouldShowUnreadIndicator,
} from '@fedi/common/utils/matrix'

import { Images } from '../../../assets/images'
import { useAppDispatch, useAppSelector } from '../../../state/hooks'
import { NavigationHook } from '../../../types/navigation'
import { ChatFilterPill, ChatFilterPills } from './ChatFilterPills'
import { ChatRoomActionsOverlay } from './ChatRoomActionsOverlay'
import ChatRoomTile from './ChatRoomTile'

const WINDOW_WIDTH = Dimensions.get('window').width
const ROOM_LIST_VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 1 }

type ChatFilter =
    | 'all'
    | 'unread'
    | 'groups'
    | 'dms'
    | 'announcements'
    | 'favorites'

// Category helpers — pure functions of the room. Categories are exclusive:
// an announcement channel is not counted as a group.
const isAnnouncementRoom = (r: MatrixRoom) => r.broadcastOnly === true
const isGroupRoom = (r: MatrixRoom) => !r.isDirect && !isAnnouncementRoom(r)
const isDmRoom = (r: MatrixRoom) => r.isDirect
const isUnreadRoom = (r: MatrixRoom) =>
    shouldShowUnreadIndicator(r.notificationCount, r.isMarkedUnread)

const ChatsList: React.FC = () => {
    const { theme } = useTheme()
    const { t } = useTranslation()
    const navigation = useNavigation<NavigationHook>()
    const dispatch = useAppDispatch()
    const fedimint = useFedimint()

    const rooms = useAppSelector(selectMatrixChatsList, areChatListRoomsEqual)
    const notificationModes = useAppSelector(
        s => s.matrix.roomNotificationMode,
    )
    const favoriteRoomIds = useAppSelector(selectFavoriteRoomIds)
    const [isRefetching, setIsRefetching] = useState(false)
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
    // Session-local: defaults to 'all' and does not persist across relaunches.
    const [filter, setFilter] = useState<ChatFilter>('all')
    const isFocused = useIsFocused()
    const { updateVisibleRoomIds } = useVisibleRoomIdsSubscription(isFocused)

    const listRef = useRef<FlatList<MatrixRoom>>(null)
    // Tracks rooms shown in the Unread view so a conversation marked read stays
    // visible until the user navigates away (cleared on blur / filter change).
    const stickyUnreadIds = useRef<Set<string>>(new Set())

    const handleRefresh = useCallback(() => {
        setIsRefetching(true)
        // Refresh default chat previews in background (don't block loading indicator)
        dispatch(previewAllDefaultChats({ fedimint }))
        // Only wait for room list refresh before clearing loading state
        dispatch(refetchMatrixRoomList({ fedimint }))
            .catch(() => null) // no-op
            .finally(() => setIsRefetching(false))
    }, [dispatch, fedimint])

    const handleLongPressChat = useCallback((chat: MatrixRoom) => {
        Vibration.vibrate(10)
        setSelectedRoomId(chat.id)
    }, [])

    const handleOpenChat = useCallback(
        (chat: MatrixRoom) => {
            navigation.navigate('ChatRoomConversation', {
                roomId: chat.id,
                chatType: chat.isDirect ? ChatType.direct : ChatType.group,
            })
        },
        [navigation],
    )

    // Badge counts. Unread excludes muted; Groups counts groups with unread.
    const unreadCount = useMemo(
        () =>
            rooms.filter(
                r => isUnreadRoom(r) && notificationModes[r.id] !== 'mute',
            ).length,
        [rooms, notificationModes],
    )
    const groupsUnreadCount = useMemo(
        () =>
            rooms.filter(
                r =>
                    isGroupRoom(r) &&
                    isUnreadRoom(r) &&
                    notificationModes[r.id] !== 'mute',
            ).length,
        [rooms, notificationModes],
    )

    // Clear the sticky Unread set whenever we leave the Unread view or the
    // screen loses focus, so reads only "stick" within a single visit.
    useEffect(() => {
        if (filter !== 'unread' || !isFocused) {
            stickyUnreadIds.current = new Set()
        }
    }, [filter, isFocused])

    // Selecting a pill resets the list scroll to the top.
    useEffect(() => {
        listRef.current?.scrollToOffset({ offset: 0, animated: false })
    }, [filter])

    const filteredRooms = useMemo(() => {
        switch (filter) {
            case 'unread':
                // Muted chats with unreads still appear here (just excluded from
                // the badge). A read chat persists until navigate-away via the
                // sticky set.
                return rooms.filter(r => {
                    if (isUnreadRoom(r)) {
                        stickyUnreadIds.current.add(r.id)
                        return true
                    }
                    return stickyUnreadIds.current.has(r.id)
                })
            case 'groups':
                return rooms.filter(isGroupRoom)
            case 'dms':
                return rooms.filter(isDmRoom)
            case 'announcements':
                return rooms.filter(isAnnouncementRoom)
            case 'favorites':
                return rooms.filter(r => favoriteRoomIds.includes(r.id))
            case 'all':
            default:
                return rooms
        }
    }, [rooms, filter, favoriteRoomIds])

    const pills: ChatFilterPill<ChatFilter>[] = useMemo(
        () => [
            { value: 'all', label: t('words.all') },
            {
                value: 'unread',
                label: t('feature.chat.filters.unread'),
                count: unreadCount,
            },
            {
                value: 'groups',
                label: t('feature.chat.filters.groups'),
                count: groupsUnreadCount,
            },
            { value: 'dms', label: t('feature.chat.filters.dms') },
            { value: 'announcements', label: t('words.announcements') },
            {
                value: 'favorites',
                label: t('feature.chat.filters.favorites'),
            },
        ],
        [t, unreadCount, groupsUnreadCount],
    )

    const emptyMessage = useMemo(() => {
        switch (filter) {
            case 'unread':
                return t('feature.chat.filters.empty-unread')
            case 'groups':
                return t('feature.chat.filters.empty-groups')
            case 'dms':
                return t('feature.chat.filters.empty-dms')
            case 'announcements':
                return t('feature.chat.filters.empty-announcements')
            case 'favorites':
                return t('feature.chat.filters.empty-favorites')
            default:
                return ''
        }
    }, [filter, t])

    const renderChat: ListRenderItem<MatrixRoom> = useCallback(
        ({ item }) => {
            return (
                <ErrorBoundary fallback={null}>
                    <ChatRoomTile
                        room={item}
                        onSelect={handleOpenChat}
                        onLongPress={handleLongPressChat}
                    />
                </ErrorBoundary>
            )
        },
        [handleLongPressChat, handleOpenChat],
    )

    const handleViewableItemsChanged = useCallback(
        ({
            viewableItems,
        }: {
            viewableItems: Array<ViewToken<MatrixRoom>>
        }) => {
            const nextVisibleRoomIds = viewableItems
                .map(item => item.item?.id)
                .filter((roomId): roomId is string => Boolean(roomId))

            updateVisibleRoomIds(nextVisibleRoomIds)
        },
        [updateVisibleRoomIds],
    )

    // Truly empty chat list (no conversations at all) keeps the illustration.
    if (rooms.length === 0) {
        return (
            <Image
                resizeMode="contain"
                source={Images.IllustrationChat}
                style={styles(theme).emptyImage}
            />
        )
    }

    return (
        <>
            <ChatFilterPills
                pills={pills}
                selected={filter}
                onSelect={setFilter}
                onAddPress={() => {
                    /* reserved for custom filters in a later version */
                }}
            />
            {filteredRooms.length === 0 ? (
                <View style={styles(theme).emptyState}>
                    <Text caption style={styles(theme).emptyStateText}>
                        {emptyMessage}
                    </Text>
                </View>
            ) : (
                <FlatList
                    ref={listRef}
                    style={styles(theme).container}
                    contentContainerStyle={styles(theme).content}
                    data={filteredRooms}
                    renderItem={renderChat}
                    onRefresh={handleRefresh}
                    refreshing={isRefetching}
                    keyExtractor={item => `${item.id}`}
                    progressViewOffset={-10}
                    // optimization that allows skipping the measurement of dynamic content
                    // for fixed-size list items
                    getItemLayout={(data, index) => ({
                        length: WINDOW_WIDTH,
                        offset: 48 * index,
                        index,
                    })}
                    onViewableItemsChanged={handleViewableItemsChanged}
                    viewabilityConfig={ROOM_LIST_VIEWABILITY_CONFIG}
                />
            )}
            <ChatRoomActionsOverlay
                show={selectedRoomId !== null}
                onDismiss={() => setSelectedRoomId(null)}
                selectedRoomId={selectedRoomId}
            />
        </>
    )
}

const styles = (theme: Theme) =>
    StyleSheet.create({
        container: {
            flex: 1,
            width: '100%',
        },
        content: {
            paddingBottom: theme.spacing.sm,
            paddingHorizontal: theme.spacing.sm,
        },
        emptyImage: {
            width: 200,
            height: 200,
            marginBottom: theme.spacing.xxl,
        },
        emptyState: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: theme.spacing.lg,
        },
        emptyStateText: {
            color: theme.colors.grey,
            textAlign: 'center',
        },
    })

export default ChatsList
