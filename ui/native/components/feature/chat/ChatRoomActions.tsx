import { useNavigation } from '@react-navigation/native'
import { Text, Theme, useTheme } from '@rneui/themed'
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'

import { useFedimint } from '@fedi/common/hooks/fedimint'
import { useToast } from '@fedi/common/hooks/toast'
import {
    selectMatrixRoomIsFavorite,
    selectMatrixRoomNotificationMode,
    selectRoomNickname,
    setRoomFavorite,
    setRoomNickname,
    updateMatrixRoomNotificationMode,
} from '@fedi/common/redux'
import { MatrixRoom } from '@fedi/common/types'
import { RpcRoomNotificationMode } from '@fedi/common/types/bindings'
import { makeLog } from '@fedi/common/utils/log'
import SvgImage, { SvgImageName } from '@fedi/native/components/ui/SvgImage'
import { useAppDispatch, useAppSelector } from '@fedi/native/state/hooks'
import { resetToChatSettings } from '@fedi/native/state/navigation'

import { FieldInput } from '../../ui/FieldInput'
import { Column } from '../../ui/Flex'
import ChatRoomAction from './ChatAction'

export type Props = {
    room: MatrixRoom
    dismiss: () => void
}

type Action = {
    id: number
    dataId?: string
    label: string
    icon: SvgImageName
    onPress: () => void
}

const log = makeLog('chat/ChatRoomActions')

const ChatRoomActions: React.FC<Props> = ({ room, dismiss }: Props) => {
    const [loadingAction, setLoadingAction] = useState<number | null>(null)

    const { t } = useTranslation()
    const { theme } = useTheme()

    const navigation = useNavigation()
    const dispatch = useAppDispatch()
    const fedimint = useFedimint()
    const toast = useToast()

    const notificationMode = useAppSelector(s =>
        selectMatrixRoomNotificationMode(s, room.id),
    )
    const isFavorite = useAppSelector(s =>
        selectMatrixRoomIsFavorite(s, room.id),
    )
    const currentNickname = useAppSelector(s =>
        selectRoomNickname(s, room.id),
    )
    const [editingNickname, setEditingNickname] = useState(false)
    const [nicknameInput, setNicknameInput] = useState('')

    const handleStartEditNickname = () => {
        // Prefill with the current nickname, or the contact's name, so the
        // existing value is visible and editable.
        setNicknameInput(currentNickname || room.name || '')
        setEditingNickname(true)
    }

    const handleSaveNickname = () => {
        dispatch(setRoomNickname({ roomId: room.id, nickname: nicknameInput }))
        toast.show({
            content: nicknameInput.trim()
                ? t('feature.chat.nickname-success')
                : t('feature.chat.nickname-removed'),
            status: 'success',
        })
        dismiss()
    }

    const handleToggleFavorite = () => {
        setLoadingAction(4)
        dispatch(setRoomFavorite({ roomId: room.id, isFavorite: !isFavorite }))
        toast.show({
            content: isFavorite
                ? t('feature.chat.unfavorite-success')
                : t('feature.chat.favorite-success'),
            status: 'success',
        })
        dismiss()
        setLoadingAction(null)
    }

    const actions: Action[] = [
        {
            id: 0,
            label: t('feature.chat.open-chat'),
            icon: 'Chat',
            onPress: async () => {
                setLoadingAction(0)
                navigation.navigate('ChatRoomConversation', {
                    roomId: room.id,
                })
                dismiss()
                setLoadingAction(null)
            },
        },
        {
            id: 4,
            label: isFavorite
                ? t('feature.chat.unfavorite')
                : t('feature.chat.favorite'),
            icon: isFavorite ? 'Star' : 'StarOutline',
            onPress: handleToggleFavorite,
        },
        // Nicknames apply to 1:1 user chats only — not groups or channels.
        ...(room.isDirect
            ? ([
                  {
                      id: 5,
                      label: currentNickname
                          ? t('feature.chat.edit-nickname')
                          : t('feature.chat.set-nickname'),
                      icon: 'User',
                      onPress: handleStartEditNickname,
                  },
              ] as Action[])
            : []),
        {
            id: 1,
            label: t('feature.chat.chat-settings'),
            icon: 'Cog',
            onPress: async () => {
                setLoadingAction(1)
                navigation.dispatch(resetToChatSettings(room.id))
                dismiss()
                setLoadingAction(null)
            },
        },
    ]
    const handleUpdateNotificationMode = async (
        id: number,
        mode: RpcRoomNotificationMode,
    ) => {
        setLoadingAction(id)
        try {
            log.info(`Updating notifications for room ${room.id} to ${mode}`)
            await dispatch(
                updateMatrixRoomNotificationMode({
                    fedimint,
                    roomId: room.id,
                    mode,
                }),
            ).unwrap()
            toast.show({
                content: t('feature.chat.notification-update-success'),
                status: 'success',
            })
        } catch (err) {
            log.error('Failed to update notifications for room', err)
            toast.error(t, 'feature.errors.failed-to-update-notification')
        }
        setLoadingAction(null)
        dismiss()
    }

    const notificationActions: Action[] = [
        {
            id: 2,
            dataId: 'allMessages',
            label: t('feature.chat.notification-always'),
            icon: 'Bell',
            onPress: () => handleUpdateNotificationMode(2, 'allMessages'),
        },
        // {
        //     id: 4,
        //     label: t('feature.chat.notification-mentions'),
        //     dataId: 'mentionsAndKeywordsOnly',
        //     icon: 'User',
        //     onPress: () =>
        //         handleUpdateNotificationMode(4, 'mentionsAndKeywordsOnly'),
        // },
        {
            id: 3,
            dataId: 'mute',
            label: t('feature.chat.notification-mute'),
            icon: 'Close',
            onPress: () => handleUpdateNotificationMode(3, 'mute'),
        },
    ]

    const getIsDisabled = (dataId?: string) => {
        if (!dataId) return true
        if (dataId === notificationMode) return true
        return false
    }

    if (editingNickname) {
        return (
            <View style={styles(theme).editContainer}>
                <Column align="stretch" gap="sm" fullWidth>
                    <Text caption style={styles(theme).sectionTitle}>
                        {currentNickname
                            ? t('feature.chat.edit-nickname')
                            : t('feature.chat.set-nickname')}
                    </Text>
                    <FieldInput
                        value={nicknameInput}
                        onChangeText={setNicknameInput}
                        placeholder={room.name || ''}
                        autoFocus
                        returnKeyType="done"
                        onSubmitEditing={handleSaveNickname}
                    />
                    <ChatRoomAction
                        leftIcon={<SvgImage name={'Check'} />}
                        label={t('words.save')}
                        onPress={handleSaveNickname}
                    />
                    <ChatRoomAction
                        leftIcon={<SvgImage name={'Close'} />}
                        label={t('words.cancel')}
                        onPress={() => setEditingNickname(false)}
                    />
                </Column>
            </View>
        )
    }

    return (
        <View style={styles(theme).container}>
            <Column align="start">
                <Text
                    caption
                    style={styles(theme).sectionTitle}
                    numberOfLines={1}
                    adjustsFontSizeToFit>
                    {t('words.actions')}
                </Text>
                {actions.map(action => (
                    <ChatRoomAction
                        key={action.id}
                        leftIcon={<SvgImage name={action.icon} />}
                        rightIcon={<SvgImage name={'ChevronRight'} />}
                        label={action.label}
                        isLoading={loadingAction === action.id}
                        onPress={() => action.onPress()}
                    />
                ))}
            </Column>
            <Column align="start">
                <Text
                    caption
                    style={styles(theme).sectionTitle}
                    numberOfLines={1}
                    adjustsFontSizeToFit>
                    {t('feature.chat.notification-settings')}
                </Text>
                {notificationActions.map(action => (
                    <ChatRoomAction
                        key={action.id}
                        leftIcon={<SvgImage name={action.icon} />}
                        label={action.label}
                        onPress={() => action.onPress()}
                        disabled={getIsDisabled(action.dataId)}
                        disabledStyle={{ opacity: 0.5 }}
                        isLoading={loadingAction === action.id}
                        rightIcon={
                            action.dataId === notificationMode && (
                                <SvgImage name={'Check'} />
                            )
                        }
                    />
                ))}
            </Column>
        </View>
    )
}

const styles = (theme: Theme) =>
    StyleSheet.create({
        container: {
            justifyContent: 'space-evenly',
            alignItems: 'center',
            padding: theme.spacing.lg,
            paddingTop: 0,
        },
        editContainer: {
            width: '100%',
            padding: theme.spacing.lg,
            paddingTop: 0,
        },
        sectionTitle: {
            color: theme.colors.primaryLight,
            paddingVertical: theme.spacing.sm,
        },
    })

export default ChatRoomActions
