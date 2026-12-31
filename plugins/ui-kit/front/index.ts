import type { FrontPlugin } from '@local-ai/plugin-contracts/front'

/** Активирует библиотечный плагин, не добавляя собственных элементов оболочки. */
const activateUiKit = (): void => undefined

/** Публичный набор изоморфных компонентов без React-контекстов приложения. */
export { Autocomplete } from './ui/Autocomplete'
export type {
  AutocompleteOption,
  AutocompleteProps,
} from './ui/Autocomplete/interfaces'
export { Button } from './ui/Button'
export type { ButtonProps } from './ui/Button/interfaces'
export { Checkbox } from './ui/Checkbox'
export type { CheckboxProps } from './ui/Checkbox/interfaces'
export { Dock } from './ui/Dock'
export { DockButton } from './ui/Dock/Button'
export type { DockButtonProps } from './ui/Dock/Button/interfaces'
export type { DockProps } from './ui/Dock/interfaces'
export { ExpandableText } from './ui/ExpandableText'
export type {
  ExpandableTextProps,
  ExpandableTextTone,
} from './ui/ExpandableText/interfaces'
export { DesktopShortcut } from './ui/DesktopShortcut'
export { Markdown } from './ui/Markdown'
export { MarkdownEditor } from './ui/Markdown/Editor'
export type { MarkdownEditorProps } from './ui/Markdown/Editor/interfaces'
export type { MarkdownProps } from './ui/Markdown/interfaces'
export { getResizedImagePath } from './helpers/getResizedImagePath'
export type { ImageSize } from './helpers/interfaces'
export { Popover } from './ui/Popover'
export type { PopoverPlacement, PopoverProps } from './ui/Popover/interfaces'
export { Snackbar } from './ui/Snackbar'
export type { SnackbarProps, SnackbarVariant } from './ui/Snackbar/interfaces'
export { StartMenu } from './ui/StartMenu'
export type { StartMenuEntry } from './ui/StartMenu/interfaces'
export { Tabs } from './ui/Tabs'
export type { TabsItem, TabsProps } from './ui/Tabs/interfaces'
export { TopPanel } from './ui/TopPanel'
export { TopPanelButton } from './ui/TopPanel/Button'
export type { TopPanelButtonProps } from './ui/TopPanel/Button/interfaces'
export type { TopPanelProps } from './ui/TopPanel/interfaces'
export { TriStateCheckbox } from './ui/TriStateCheckbox'
export type { TriStateCheckboxProps } from './ui/TriStateCheckbox/interfaces'
export { Window } from './ui/Window'
export type { WindowPosition, WindowSize } from './ui/Window/interfaces'

/** Описание библиотеки интерфейсных примитивов для ядра. */
export const uiKitPlugin: FrontPlugin = {
  id: 'ui-kit',
  activate: activateUiKit,
}

export default uiKitPlugin
