import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Button, Input, Text, Theme, useTheme } from '@rneui/themed'
import React, { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet } from 'react-native'

import { NICKNAME_MAX_LENGTH } from '@fedi/common/constants/matrix'
import { useFedimint } from '@fedi/common/hooks/fedimint'
import { useToast } from '@fedi/common/hooks/toast'
import {
    selectMatrixRoom,
    selectNicknameForUser,
    setContactNickname,
} from '@fedi/common/redux'
import { matrixIdToUsername } from '@fedi/common/utils/matrix'

import { ChatSettingsAvatar } from '../components/feature/chat/ChatSettingsAvatar'
import { Column } from '../components/ui/Flex'
import HoloLoader from '../components/ui/HoloLoader'
import KeyboardAwareWrapper from '../components/ui/KeyboardAwareWrapper'
import { SafeAreaContainer } from '../components/ui/SafeArea'
import { useAppDispatch, useAppSelector } from '../state/hooks'
import { resetToChatSettings } from '../state/navigation'
import type { RootStackParamList } from '../types/navigation'

export type Props = NativeStackScreenProps<
    RootStackParamList,
    'EditContactNickname'
>

const EditContactNickname: React.FC<Props> = ({ navigation, route }: Props) => {
    const { theme } = useTheme()
    const { t } = useTranslation()
    const dispatch = useAppDispatch()
    const fedimint = useFedimint()
    const toast = useToast()
    const { roomId } = route.params
    const room = useAppSelector(s => selectMatrixRoom(s, roomId))
    const userId = room?.directUserId
    const currentNickname = useAppSelector(s =>
        selectNicknameForUser(s, userId),
    )
    const [nickname, setNickname] = useState<string>(currentNickname ?? '')
    const [isSaving, setIsSaving] = useState<boolean>(false)

    const style = styles(theme)

    const saveNickname = useCallback(
        async (value: string) => {
            if (!userId) return
            setIsSaving(true)
            try {
                await dispatch(
                    setContactNickname({ fedimint, userId, nickname: value }),
                ).unwrap()
                navigation.dispatch(resetToChatSettings(roomId))
            } catch (err) {
                toast.error(t, 'errors.unknown-error')
            }
            setIsSaving(false)
        },
        [userId, dispatch, fedimint, navigation, roomId, toast, t],
    )

    if (!room || !userId) return <HoloLoader />

    const username = matrixIdToUsername(userId)
    const trimmed = nickname.trim()
    const hasExistingNickname = !!currentNickname
    // Disable saving when there's no change from what's already stored.
    const isUnchanged = trimmed === (currentNickname ?? '')

    return (
        <KeyboardAwareWrapper>
            <SafeAreaContainer style={style.container} edges="notop">
                <ChatSettingsAvatar room={room} />
                <Column gap="sm" fullWidth style={style.inputWrapper}>
                    <Text caption style={style.inputLabel}>
                        {t('feature.chat.nickname')}
                    </Text>
                    <Input
                        testID="NicknameInput"
                        onChangeText={setNickname}
                        value={nickname}
                        placeholder={username}
                        returnKeyType="done"
                        containerStyle={style.textInputOuter}
                        inputContainerStyle={style.textInputInner}
                        autoFocus
                        autoCorrect={false}
                        onSubmitEditing={() => {
                            if (!isUnchanged) saveNickname(nickname)
                        }}
                        maxLength={NICKNAME_MAX_LENGTH}
                    />
                    <Text caption style={style.helperText}>
                        {t('feature.chat.nickname-description')}
                    </Text>
                </Column>
                <Column gap="sm" fullWidth style={style.buttons}>
                    {hasExistingNickname && (
                        <Button
                            testID="RemoveNicknameButton"
                            fullWidth
                            type="clear"
                            title={t('feature.chat.remove-nickname')}
                            onPress={() => saveNickname('')}
                            disabled={isSaving}
                        />
                    )}
                    <Button
                        testID="SaveNicknameButton"
                        fullWidth
                        title={t('phrases.save-changes')}
                        onPress={() => saveNickname(nickname)}
                        loading={isSaving}
                        disabled={isSaving || isUnchanged}
                    />
                </Column>
            </SafeAreaContainer>
        </KeyboardAwareWrapper>
    )
}

const styles = (theme: Theme) =>
    StyleSheet.create({
        container: {
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
        },
        buttons: {
            marginTop: 'auto',
        },
        inputWrapper: {
            marginTop: theme.spacing.xl,
        },
        inputLabel: {
            textAlign: 'left',
            marginLeft: theme.spacing.sm,
        },
        helperText: {
            marginLeft: theme.spacing.sm,
            color: theme.colors.primaryLight,
        },
        textInputInner: {
            borderBottomWidth: 0,
            height: '100%',
        },
        textInputOuter: {
            width: '100%',
            borderColor: theme.colors.primaryVeryLight,
            borderWidth: 1,
            borderRadius: theme.borders.defaultRadius,
        },
    })

export default EditContactNickname
