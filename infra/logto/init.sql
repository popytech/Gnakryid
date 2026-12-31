-- Application machine à machine qui permet à bootstrap.ts de configurer Logto.
-- :id et :secret sont fournis par psql (-v).
INSERT INTO applications (tenant_id, id, name, secret, type, oidc_client_metadata)
VALUES ('default', :'id', 'GNAKRY ID (gestion)', :'secret', 'MachineToMachine', '{"redirectUris":[],"postLogoutRedirectUris":[]}')
ON CONFLICT (id) DO UPDATE SET secret = EXCLUDED.secret;
INSERT INTO application_secrets (tenant_id, application_id, name, value)
VALUES ('default', :'id', 'principal', :'secret') ON CONFLICT (tenant_id, application_id, name) DO UPDATE SET value = EXCLUDED.value;
INSERT INTO applications_roles (tenant_id, id, application_id, role_id)
SELECT 'default', 'gnakryid-mapi-role', :'id', id FROM roles WHERE tenant_id='default' AND name='Logto Management API access'
ON CONFLICT DO NOTHING;
