-- ============================================================================
-- 006_block_textarea_type.sql — allow 'textarea' as a content block type
-- ============================================================================
--
-- 004 defined the allowed block types but omitted 'textarea', which is the
-- right editor for multi-line plain text (hero paragraphs, founder bio) where
-- 'text' is too small and 'richtext' invites markup we do not want escaped
-- into the storefront.
--
-- Written as a new migration rather than an edit to 004: that file has already
-- been applied, and the runner's checksum guard deliberately refuses to let an
-- applied migration change underneath it.

ALTER TABLE content_blocks DROP CONSTRAINT content_blocks_type_known;

ALTER TABLE content_blocks ADD CONSTRAINT content_blocks_type_known CHECK (
  block_type IN ('text', 'textarea', 'richtext', 'image', 'list', 'json', 'number', 'boolean', 'url')
);
