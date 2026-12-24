import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  CreateLink,
  DiffSourceToggleWrapper,
  InsertCodeBlock,
  InsertImage,
  InsertTable,
  InsertThematicBreak,
  ListsToggle,
  Separator,
  StrikeThroughSupSubToggles,
  UndoRedo,
} from '@mdxeditor/editor'
import type React from 'react'
import { memo } from 'react'

/** Собирает панель действий редактора Markdown из кнопок MDXEditor. */
const MarkdownEditorToolbarComponent: React.FC = () => (
  <DiffSourceToggleWrapper>
    <UndoRedo />
    <Separator />
    <BoldItalicUnderlineToggles />
    <StrikeThroughSupSubToggles />
    <BlockTypeSelect />
    <ListsToggle />
    <Separator />
    <InsertCodeBlock />
    <InsertThematicBreak />
    <InsertTable />
    <CreateLink />
    <InsertImage />
  </DiffSourceToggleWrapper>
)

/** Панель действий редактора Markdown. */
export const MarkdownEditorToolbar = memo(MarkdownEditorToolbarComponent)
