package br.com.chfb.imoveis.coreapi.entity;

import br.com.chfb.imoveis.sharedkernel.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

/** Um evento da conta: o que aconteceu, quem fez, de onde e quando ({@code criadoEm}). */
@Entity
@Table(name = "usuario_auditoria")
public class UsuarioAuditoria extends BaseEntity {

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    /** Nulo para o sistema/moderação automática ou se a conta de quem fez foi apagada (o nome fica). */
    @Column(name = "autor_id")
    private Long autorId;

    @Column(name = "autor_nome", length = 120)
    private String autorNome;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrigemEvento origem;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private EventoConta evento;

    @Column(length = 300)
    private String resumo;

    /** JSON no formato de {@code ContaDtos.DetalhesAuditoria}. */
    @Column(columnDefinition = "text")
    private String detalhes;

    @Column(length = 64)
    private String ip;

    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }
    public Long getAutorId() { return autorId; }
    public void setAutorId(Long autorId) { this.autorId = autorId; }
    public String getAutorNome() { return autorNome; }
    public void setAutorNome(String autorNome) { this.autorNome = autorNome; }
    public OrigemEvento getOrigem() { return origem; }
    public void setOrigem(OrigemEvento origem) { this.origem = origem; }
    public EventoConta getEvento() { return evento; }
    public void setEvento(EventoConta evento) { this.evento = evento; }
    public String getResumo() { return resumo; }
    public void setResumo(String resumo) { this.resumo = resumo; }
    public String getDetalhes() { return detalhes; }
    public void setDetalhes(String detalhes) { this.detalhes = detalhes; }
    public String getIp() { return ip; }
    public void setIp(String ip) { this.ip = ip; }
}
