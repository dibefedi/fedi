import { useNavigation } from '@react-navigation/native'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Text, Theme, useTheme } from '@rneui/themed'
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
    Image,
    ImageSourcePropType,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native'

import {
    BUY_BITCOIN_MINIAPPS,
    SELL_BITCOIN_MINIAPPS,
} from '@fedi/common/constants/fedimods'
import { openMiniAppSession } from '@fedi/common/redux'
import { FediMod } from '@fedi/common/types'

import { FediModImages } from '../assets/images'
import { Column, Row } from '../components/ui/Flex'
import { Pressable } from '../components/ui/Pressable'
import { SafeAreaContainer } from '../components/ui/SafeArea'
import SvgImage from '../components/ui/SvgImage'
import { useAppDispatch } from '../state/hooks'
import { NavigationHook, RootStackParamList } from '../types/navigation'

export type Props = NativeStackScreenProps<
    RootStackParamList,
    'BitcoinProviders'
>

const BitcoinProviders: React.FC<Props> = ({ route }: Props) => {
    const { mode } = route.params
    const { theme } = useTheme()
    const { t } = useTranslation()
    const navigation = useNavigation<NavigationHook>()
    const dispatch = useAppDispatch()

    const style = styles(theme)
    const providers =
        mode === 'buy' ? BUY_BITCOIN_MINIAPPS : SELL_BITCOIN_MINIAPPS

    const handleSelectProvider = (provider: FediMod) => {
        dispatch(
            openMiniAppSession({
                miniAppId: provider.id,
                url: provider.url,
            }),
        )
        navigation.navigate('FediModBrowser')
    }

    if (providers.length === 0) {
        return (
            <SafeAreaContainer edges="notop">
                <Column center grow gap="md">
                    <SvgImage name="BitcoinCircle" size={48} color="grey" />
                    <Text caption style={style.mutedText}>
                        {t('feature.wallet.bitcoin-providers-empty')}
                    </Text>
                </Column>
            </SafeAreaContainer>
        )
    }

    return (
        <SafeAreaContainer edges="notop">
            <ScrollView
                style={style.scrollContainer}
                contentContainerStyle={style.contentContainer}>
                <Column gap="lg" fullWidth>
                    <Text caption style={style.mutedText}>
                        {mode === 'buy'
                            ? t('feature.wallet.buy-bitcoin-guidance')
                            : t('feature.wallet.sell-bitcoin-guidance')}
                    </Text>
                    <Column gap="sm" fullWidth>
                        {providers.map(provider => (
                            <ProviderRow
                                key={provider.id}
                                provider={provider}
                                onPress={handleSelectProvider}
                            />
                        ))}
                    </Column>
                </Column>
            </ScrollView>
        </SafeAreaContainer>
    )
}

interface ProviderRowProps {
    provider: FediMod
    onPress: (provider: FediMod) => void
}

const ProviderRow: React.FC<ProviderRowProps> = ({ provider, onPress }) => {
    const { theme } = useTheme()
    const style = styles(theme)

    const [imageSrc, setImageSrc] = useState<ImageSourcePropType>(
        FediModImages[provider.id] ||
            (provider.imageUrl
                ? { uri: provider.imageUrl, cache: 'force-cache' }
                : FediModImages.default),
    )

    return (
        <Pressable
            containerStyle={style.row}
            onPress={() => onPress(provider)}
            testID={provider.title
                .concat('ProviderButton')
                .replaceAll(' ', '')}>
            <Row align="center" gap="md" fullWidth>
                <Image
                    style={style.icon}
                    source={imageSrc}
                    resizeMode="contain"
                    onError={() => setImageSrc(FediModImages.default)}
                />
                <View style={style.rowText}>
                    <Text medium>{provider.title}</Text>
                </View>
                <SvgImage
                    name="ChevronRight"
                    color={theme.colors.darkGrey}
                    size="sm"
                />
            </Row>
        </Pressable>
    )
}

const styles = (theme: Theme) =>
    StyleSheet.create({
        scrollContainer: {
            flex: 1,
        },
        contentContainer: {
            flexGrow: 1,
        },
        mutedText: {
            color: theme.colors.darkGrey,
        },
        row: {
            width: '100%',
            paddingVertical: theme.spacing.sm,
            paddingHorizontal: 0,
        },
        rowText: {
            flex: 1,
        },
        icon: {
            width: 32,
            height: 32,
            overflow: 'hidden',
            borderRadius: 8,
        },
    })

export default BitcoinProviders
