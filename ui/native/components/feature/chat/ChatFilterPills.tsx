import { Text, Theme, useTheme } from '@rneui/themed'
import React from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

export type ChatFilterPill<T extends string> = {
    value: T
    label: string
    /** Optional count badge. Omit (or 0) to hide the badge. */
    count?: number
}

interface Props<T extends string> {
    pills: ChatFilterPill<T>[]
    selected: T
    onSelect: (value: T) => void
    /** Renders the reserved "+" affordance for custom filters (no-op for now). */
    onAddPress?: () => void
}

/** Badges cap at 99+. */
function formatCount(count: number): string {
    return count > 99 ? '99+' : `${count}`
}

/**
 * Single-select, horizontally-scrollable row of filter pills for the chat list.
 * Selected pill uses the green fill; unselected pills are outlined.
 */
export function ChatFilterPills<T extends string>({
    pills,
    selected,
    onSelect,
    onAddPress,
}: Props<T>) {
    const { theme } = useTheme()
    const style = styles(theme)

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={style.container}
            contentContainerStyle={style.content}>
            {pills.map(pill => {
                const isSelected = pill.value === selected
                return (
                    <TouchableOpacity
                        key={pill.value}
                        testID={`ChatFilter-${pill.value}`}
                        activeOpacity={0.8}
                        onPress={() => onSelect(pill.value)}
                        style={[
                            style.pill,
                            isSelected
                                ? style.pillSelected
                                : style.pillUnselected,
                        ]}>
                        <Text
                            caption
                            medium
                            style={
                                isSelected
                                    ? style.labelSelected
                                    : style.labelUnselected
                            }>
                            {pill.label}
                        </Text>
                        {pill.count ? (
                            <View
                                style={[
                                    style.badge,
                                    isSelected
                                        ? style.badgeSelected
                                        : style.badgeUnselected,
                                ]}>
                                <Text
                                    style={[
                                        style.badgeText,
                                        isSelected
                                            ? style.badgeTextSelected
                                            : style.badgeTextUnselected,
                                    ]}>
                                    {formatCount(pill.count)}
                                </Text>
                            </View>
                        ) : null}
                    </TouchableOpacity>
                )
            })}
            {onAddPress ? (
                <TouchableOpacity
                    testID="ChatFilter-add"
                    activeOpacity={0.8}
                    onPress={onAddPress}
                    style={[style.pill, style.pillUnselected, style.addPill]}>
                    <Text caption medium style={style.labelUnselected}>
                        +
                    </Text>
                </TouchableOpacity>
            ) : null}
        </ScrollView>
    )
}

const styles = (theme: Theme) =>
    StyleSheet.create({
        container: {
            flexGrow: 0,
            width: '100%',
        },
        content: {
            gap: theme.spacing.sm,
            paddingHorizontal: theme.spacing.sm,
            paddingVertical: theme.spacing.xs,
        },
        pill: {
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: 18,
            borderWidth: 1.5,
            minHeight: 32,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.xs,
        },
        pillSelected: {
            backgroundColor: theme.colors.success,
            borderColor: theme.colors.success,
        },
        pillUnselected: {
            backgroundColor: 'transparent',
            borderColor: theme.colors.lightGrey,
        },
        addPill: {
            paddingHorizontal: theme.spacing.md,
        },
        labelSelected: {
            color: theme.colors.white,
        },
        labelUnselected: {
            color: theme.colors.primary,
        },
        badge: {
            marginLeft: theme.spacing.xs,
            minWidth: 20,
            height: 18,
            borderRadius: 9,
            paddingHorizontal: 5,
            alignItems: 'center',
            justifyContent: 'center',
        },
        badgeSelected: {
            backgroundColor: theme.colors.white,
        },
        badgeUnselected: {
            backgroundColor: theme.colors.extraLightGrey,
        },
        badgeText: {
            fontSize: 11,
            lineHeight: 14,
            fontWeight: '600',
        },
        badgeTextSelected: {
            color: theme.colors.success,
        },
        badgeTextUnselected: {
            color: theme.colors.primary,
        },
    })
