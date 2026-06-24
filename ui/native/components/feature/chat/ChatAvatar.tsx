import { useTheme } from '@rneui/themed'
import React from 'react'

import { GUARDIANITO_BOT_DISPLAY_NAME } from '@fedi/common/constants/matrix'
import { selectNicknameForUser } from '@fedi/common/redux'
import {
    MatrixAuth,
    MatrixRoom,
    MatrixRoomMember,
    MatrixUser,
} from '@fedi/common/types'
import { matrixIdToUsername } from '@fedi/common/utils/matrix'

import { useAppSelector } from '../../../state/hooks'
import Avatar, { AvatarProps, AvatarSize } from '../../ui/Avatar'

type BaseProps = Omit<AvatarProps, 'id' | 'name' | 'icon'>
type RoomProps = BaseProps & {
    room: Pick<
        MatrixRoom,
        | 'id'
        | 'name'
        | 'isDirect'
        | 'broadcastOnly'
        | 'avatarUrl'
        | 'directUserId'
        | 'isBlocked'
    >
}
type UserProps = BaseProps & {
    user: Pick<MatrixUser, 'id' | 'displayName' | 'avatarUrl'> & {
        membership?: MatrixRoomMember['membership']
    }
}
export const matrixAuthToAvatarProps = (
    matrixAuth: MatrixAuth,
): ChatAvatarProps => ({
    user: {
        ...matrixAuth,
        id: matrixAuth?.userId,
    },
})

export type ChatAvatarProps =
    | RoomProps
    | (UserProps & { maxFontSizeMultiplier?: number; size?: AvatarSize })

const ChatAvatar: React.FC<ChatAvatarProps> = props => {
    const { theme } = useTheme()
    let id: string | undefined
    let name: string | null
    let icon: AvatarProps['icon'] | undefined
    let src: string | undefined
    let avatarProps: BaseProps
    let isBlocked: boolean | undefined
    if ('room' in props) {
        const { room, ...rest } = props
        id = room.directUserId || room.id
        name = room.name
        icon =
            room.name === GUARDIANITO_BOT_DISPLAY_NAME
                ? 'FediQrLogo'
                : room.isDirect
                  ? undefined
                  : room.broadcastOnly
                    ? 'SpeakerPhone'
                    : 'SocialPeople'
        src = room.avatarUrl ?? undefined
        avatarProps = rest
        isBlocked = room.isBlocked
    } else {
        const { user, ...rest } = props
        id = user.id
        name = user.displayName || matrixIdToUsername(user.id)
        if (user.membership) {
            icon =
                user.displayName === GUARDIANITO_BOT_DISPLAY_NAME
                    ? 'FediQrLogo'
                    : user.membership === 'join'
                      ? undefined
                      : 'User'
        }
        src = user.avatarUrl
        avatarProps = rest
    }

    const size = avatarProps.size || AvatarSize.sm

    const maxFontSizeMultiplier =
        props.maxFontSizeMultiplier ||
        theme.multipliers.defaultMaxFontMultiplier

    // Prefer the local private nickname for the avatar initials. `id` resolves
    // to the contact's Matrix user id for direct chats and user avatars, so a
    // nickname lookup naturally applies there and is skipped for group rooms.
    const nickname = useAppSelector(s => selectNicknameForUser(s, id))
    const displayedName = nickname || name

    return (
        <Avatar
            size={size}
            id={id || ''}
            name={displayedName || '?'}
            icon={icon}
            testID={`Icon${icon}`}
            url={src}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            isBlocked={isBlocked}
            {...avatarProps}
        />
    )
}

export default ChatAvatar
