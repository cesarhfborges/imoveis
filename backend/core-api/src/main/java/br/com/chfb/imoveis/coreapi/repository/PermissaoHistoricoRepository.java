package br.com.chfb.imoveis.coreapi.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.chfb.imoveis.coreapi.entity.PermissaoHistorico;

public interface PermissaoHistoricoRepository extends JpaRepository<PermissaoHistorico, Long> {

    List<PermissaoHistorico> findTop50ByUsuarioIdOrderByCriadoEmDescIdDesc(Long usuarioId);
}
