-- Contas de corretor/imobiliária deixam de ser também contas de cliente: quem tem o papel CORRETOR perde o papel
-- CLIENTE (e, com isso, não entra mais como cliente). Administradores não mudam.
delete from usuario_papeis p
where p.papel = 'CLIENTE'
  and exists (select 1 from usuario_papeis c where c.usuario_id = p.usuario_id and c.papel = 'CORRETOR')
  and not exists (select 1 from usuario_papeis a where a.usuario_id = p.usuario_id and a.papel = 'ADMIN');
