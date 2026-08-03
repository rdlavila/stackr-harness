-- Remove execution_mode de agent_configs e global_settings
-- O sistema sempre executa em modo real; mock é fallback automático quando não há API key

alter table agent_configs drop column execution_mode;
alter table global_settings drop column default_execution_mode;

-- Remove o tipo enum que não é mais necessário
drop type if exists execution_mode;
