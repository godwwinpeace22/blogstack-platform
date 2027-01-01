-- Publishing is now a separate permission from writing drafts, so an AI tool
-- can be given a key that cannot put anything live. Existing keys that could
-- write could also publish, and keep that ability.
UPDATE api_keys
SET scopes=json_insert(scopes,'$[#]','posts:publish')
WHERE json_valid(scopes)
  AND EXISTS(SELECT 1 FROM json_each(api_keys.scopes) WHERE value='posts:write')
  AND NOT EXISTS(SELECT 1 FROM json_each(api_keys.scopes) WHERE value='posts:publish');
