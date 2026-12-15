create function private.normalize_review_line_breaks()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  line_break_pattern constant text := $pattern$\\?(?:<br\s*/?\s*>|&lt;br\s*/?\s*&gt;)$pattern$;
begin
  new.content := regexp_replace(new.content, line_break_pattern, chr(10), 'gi');
  new.text := regexp_replace(new.text, line_break_pattern, chr(10), 'gi');
  return new;
end;
$$;

revoke all on function private.normalize_review_line_breaks() from public, anon, authenticated;

create trigger normalize_review_line_breaks
before insert or update of content, text on public.reviews
for each row execute function private.normalize_review_line_breaks();

-- Run the trigger on existing reviews containing a line-break tag.
update public.reviews
set content = content, text = text
where content ~* $pattern$(?:<br\s*/?\s*>|&lt;br\s*/?\s*&gt;)$pattern$
   or text ~* $pattern$(?:<br\s*/?\s*>|&lt;br\s*/?\s*&gt;)$pattern$;
