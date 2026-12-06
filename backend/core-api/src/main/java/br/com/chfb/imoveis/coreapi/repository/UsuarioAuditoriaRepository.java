package br.com.chfb.imoveis.coreapi.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.entity.UsuarioAuditoria;

public interface UsuarioAuditoriaRepository extends JpaRepository<UsuarioAuditoria, Long> {

    Page<UsuarioAuditoria> findByUsuarioId(Long usuarioId, Pageable pagina);

    Page<UsuarioAuditoria> findByUsuarioIdAndEvento(Long usuarioId, EventoConta evento, Pageable pagina);
}
