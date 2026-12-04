-- Learn-then-Test is now the only decision method. The columns stay, so an older build can still run.
update repos set method = 'ltt' where method <> 'ltt';
alter table repos alter column method set default 'ltt';
update user_settings set default_method = 'ltt' where default_method <> 'ltt';
alter table user_settings alter column default_method set default 'ltt';
