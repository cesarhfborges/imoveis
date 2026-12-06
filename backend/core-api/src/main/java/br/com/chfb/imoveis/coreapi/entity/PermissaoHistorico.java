package br.com.chfb.imoveis.coreapi.entity;

import br.com.chfb.imoveis.sharedkernel.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** Uma alteração nas permissões de um administrador: quem alterou, o que entrou e o que saiu. */
@Entity
@Table(name = "permissao_historico")
public class PermissaoHistorico extends BaseEntity {

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    /** Nulo se a conta de quem alterou foi apagada depois (o nome continua guardado). */
    @Column(name = "alterado_por_id")
    private Long alteradoPorId;

    @Column(name = "alterado_por_nome", length = 120)
    private String alteradoPorNome;

    /** Nomes das permissões separados por vírgula. */
    @Column(length = 2000)
    private String adicionadas;

    @Column(length = 2000)
    private String removidas;

    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }
    public Long getAlteradoPorId() { return alteradoPorId; }
    public void setAlteradoPorId(Long alteradoPorId) { this.alteradoPorId = alteradoPorId; }
    public String getAlteradoPorNome() { return alteradoPorNome; }
    public void setAlteradoPorNome(String alteradoPorNome) { this.alteradoPorNome = alteradoPorNome; }
    public String getAdicionadas() { return adicionadas; }
    public void setAdicionadas(String adicionadas) { this.adicionadas = adicionadas; }
    public String getRemovidas() { return removidas; }
    public void setRemovidas(String removidas) { this.removidas = removidas; }
}
