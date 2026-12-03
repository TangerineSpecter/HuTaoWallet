UPDATE wallet_resources
SET value = (
  SELECT json_group_array(json(
    CASE
      WHEN json_extract(record.value, '$.id') GLOB 'legacy-tx-*'
        AND length(json_extract(record.value, '$.name')) > 200
      THEN json_set(record.value, '$.name', substr(json_extract(record.value, '$.name'), 1, 200))
      ELSE record.value
    END
  ))
  FROM json_each(wallet_resources.value) AS record
)
WHERE name = 'records'
  AND EXISTS (
    SELECT 1 FROM json_each(wallet_resources.value) AS record
    WHERE json_extract(record.value, '$.id') GLOB 'legacy-tx-*'
      AND length(json_extract(record.value, '$.name')) > 200
  );
