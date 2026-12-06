package br.com.chfb.imoveis.coreapi.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Set;

import br.com.chfb.imoveis.coreapi.entity.ApiToken;
import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.entity.OrigemEvento;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** DTOs da conta do usuário, gestão de usuários e tokens de API. */
public final class ContaDtos {

    private ContaDtos() {
    }

    /**
     * Dados que o próprio usuário edita.
     *
     * @param razaoSocial    imobiliária: razão social (o {@code nome} é o nome de exibição/fantasia)
     * @param sobre          apresentação exibida aos clientes (texto simples)
     * @param regioesAtuacao bairros/regiões em que atua, separados por vírgula
     * @param atuandoDesde   ano em que começou a atuar
     * @param tipoAnunciante anunciantes: CORRETOR (CPF) ou IMOBILIARIA (CNPJ); nulo mantém o atual
     * @param documento      anunciantes: CPF ou CNPJ conforme o tipo, vazio mantém o atual; clientes: CPF opcional, vazio apaga
     */
    public record PerfilForm(@NotBlank @Size(max = 120) String nome, @Size(max = 30) String telefone,
            @Size(max = 30) String creci, @Size(max = 500) String fotoUrl,
            @Size(max = 160) String razaoSocial, @Size(max = 30) String whatsapp,
            @Email @Size(max = 160) String emailContato,
            @Pattern(regexp = "^$|^https?://\\S+$", message = "Informe o site começando com http:// ou https://") @Size(max = 200) String site,
            @Size(max = 100) String instagram, @Size(max = 200) String facebook, @Size(max = 2000) String sobre,
            @Pattern(regexp = "^$|^[A-Z]{2}$", message = "UF do CRECI inválida") String creciUf,
            @Size(max = 500) String regioesAtuacao, @Min(1900) @Max(2100) Short atuandoDesde,
            @Pattern(regexp = "^$|^\\d{2}\\.?\\d{3}-?\\d{3}$", message = "CEP inválido") String cep,
            @Size(max = 160) String logradouro, @Size(max = 20) String numero, @Size(max = 80) String complemento,
            @Size(max = 80) String bairro, @Size(max = 80) String cidade,
            @Pattern(regexp = "^$|^[A-Z]{2}$", message = "UF inválida") String uf,
            @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude,
            /** anunciantes: liga o perfil público (exige o cadastro completo, ver UsuarioService.pendenciasPerfilPublico) */
            Boolean perfilPublico,
            /** anunciantes: capa do perfil público (nula = degradê padrão) */
            @Size(max = 500) String capaUrl,
            @Pattern(regexp = "CORRETOR|IMOBILIARIA") String tipoAnunciante,
            @Pattern(regexp = "^$|^\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}$|^\\d{2}\\.?\\d{3}\\.?\\d{3}/?\\d{4}-?\\d{2}$", message = "CPF ou CNPJ inválido") String documento) {
    }

    public record SenhaForm(@NotBlank String senhaAtual, @NotBlank @Size(min = 8, max = 72) String novaSenha) {
    }

    public record UsuarioDto(Long id, String nome, String email, String telefone, String creci, String documento,
            String tipoAnunciante, String fotoUrl, boolean ativo, Set<Perfil> papeis, Set<Perfil> perfisPermitidos, Instant ultimoAcesso, Instant criadoEm,
            Instant banidoEm, String banidoMotivo, String razaoSocial, String whatsapp, String emailContato,
            String site, String instagram, String facebook, String sobre, String creciUf, String regioesAtuacao,
            Short atuandoDesde, String cep, String logradouro, String numero, String complemento, String bairro,
            String cidade, String uf, BigDecimal latitude, BigDecimal longitude, boolean perfilPublico, String capaUrl,
            String cargo, Set<Permissao> permissoes) {

        public static UsuarioDto of(Usuario u) {
            return new UsuarioDto(u.getId(), u.getNome(), u.getEmail(), u.getTelefone(), u.getCreci(), u.getDocumento(),
                    u.getTipoAnunciante(), u.getFotoUrl(),
                    u.isAtivo(), Set.copyOf(u.getPapeis()), u.perfisPermitidos(), u.getUltimoAcesso(), u.getCriadoEm(),
                    u.getBanidoEm(), u.getBanidoMotivo(), u.getRazaoSocial(), u.getWhatsapp(), u.getEmailContato(),
                    u.getSite(), u.getInstagram(), u.getFacebook(), u.getSobre(), u.getCreciUf(), u.getRegioesAtuacao(),
                    u.getAtuandoDesde(), u.getCep(), u.getLogradouro(), u.getNumero(), u.getComplemento(), u.getBairro(),
                    u.getCidade(), u.getUf(), u.getLatitude(), u.getLongitude(), u.isPerfilPublico(), u.getCapaUrl(),
                    u.getCargo(), Set.copyOf(u.getPermissoes()));
        }
    }

    public record UsuarioAdminForm(
            @NotBlank @Size(max = 120) String nome,
            @NotBlank @Email @Size(max = 160) String email,
            @Size(max = 30) String telefone,
            @Size(max = 30) String creci,
            @NotEmpty Set<Perfil> papeis,
            boolean ativo,
            @Size(min = 8, max = 72) String senha,
            /** corretores: CORRETOR (CPF) ou IMOBILIARIA (CNPJ) */
            @Pattern(regexp = "CORRETOR|IMOBILIARIA") String tipoAnunciante,
            /** corretores: CPF ou CNPJ conforme o tipo; vazio apaga */
            @Pattern(regexp = "^$|^\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}$|^\\d{2}\\.?\\d{3}\\.?\\d{3}/?\\d{4}-?\\d{2}$", message = "CPF ou CNPJ inválido") String documento,
            /** cadastro completo (página do administrador); nulo não mexe nesses dados */
            @Valid DadosAdicionais adicionais) {
    }

    /** Dados além do básico, editados na página do administrador. Campos vazios apagam. */
    public record DadosAdicionais(
            @Size(max = 500) String fotoUrl,
            @Size(max = 80) String cargo,
            @Size(max = 30) String whatsapp,
            @Email @Size(max = 160) String emailContato,
            @Size(max = 2000) String sobre,
            @Pattern(regexp = "^$|^\\d{2}\\.?\\d{3}-?\\d{3}$", message = "CEP inválido") String cep,
            @Size(max = 160) String logradouro, @Size(max = 20) String numero, @Size(max = 80) String complemento,
            @Size(max = 80) String bairro, @Size(max = 80) String cidade,
            @Pattern(regexp = "^$|^[A-Z]{2}$", message = "UF inválida") String uf) {
    }

    /** Permissões de um administrador (substitui todas). */
    public record PermissoesForm(@NotNull Set<Permissao> permissoes) {
    }

    /** Detalhes de um evento da auditoria (gravados em JSON). Listas vazias e nulos são omitidos na tela. */
    public record DetalhesAuditoria(List<Alteracao> alteracoes, List<String> adicionadas, List<String> removidas,
            String observacao) {

        public static DetalhesAuditoria campos(List<Alteracao> alteracoes) {
            return new DetalhesAuditoria(alteracoes, null, null, null);
        }

        public static DetalhesAuditoria permissoes(Collection<Permissao> entram, Collection<Permissao> saem) {
            return new DetalhesAuditoria(null, entram.stream().map(Enum::name).sorted().toList(),
                    saem.stream().map(Enum::name).sorted().toList(), null);
        }

        public static DetalhesAuditoria nota(String observacao) {
            return new DetalhesAuditoria(null, null, null, observacao);
        }
    }

    /** Um campo alterado: rótulo (como aparece na tela), valor antes e depois (nulo = vazio). */
    public record Alteracao(String campo, String antes, String depois) {
    }

    /** Um evento da conta, como aparece na tabela do histórico. */
    public record RegistroAuditoriaDto(Long id, Instant em, EventoConta evento, OrigemEvento origem, Long autorId,
            String autorNome, String resumo, String ip, DetalhesAuditoria detalhes) {
    }

    /**
     * "Remover conta" em Meus dados.
     *
     * @param disponivel     o usuário pode pedir (regra ligada e não é administrador)
     * @param diasEspera     dias de espera configurados
     * @param removerSePedirAgora quando a conta seria apagada se o pedido fosse feito agora
     * @param solicitadaEm   pedido em andamento (nulo = nenhum)
     * @param removerEm      quando a conta será apagada (nulo = nenhum pedido)
     */
    public record ExclusaoContaStatus(boolean disponivel, int diasEspera, Instant removerSePedirAgora,
            Instant solicitadaEm, Instant removerEm) {
    }

    public record ExclusaoContaForm(@NotBlank String senha) {
    }

    public record ResetSenhaForm(@NotBlank @Size(min = 8, max = 72) String novaSenha) {
    }

    /** @param escopos o que o token pode fazer (permissões; só entre as que o dono pode conceder) */
    public record ApiTokenForm(@NotBlank @Size(max = 80) String nome, @NotNull Perfil perfil,
            @Min(0) @Max(3650) Integer validadeDias,
            @NotEmpty(message = "Escolha pelo menos uma permissão para o token") Set<Permissao> escopos) {
    }

    /** Troca os escopos de um token (substitui todos). */
    public record EscoposTokenForm(@NotEmpty(message = "Escolha pelo menos uma permissão para o token") Set<Permissao> escopos) {
    }

    /**
     * @param escopos  o que foi concedido ao token
     * @param efetivos o que ele consegue fazer agora (escopos ∩ o que o dono pode hoje)
     */
    public record ApiTokenDto(Long id, String nome, String prefixo, Perfil perfil, Instant criadoEm, Instant expiraEm,
            Instant ultimoUso, Set<Permissao> escopos, Set<Permissao> efetivos) {

        public static ApiTokenDto of(ApiToken t, Set<Permissao> efetivos) {
            return new ApiTokenDto(t.getId(), t.getNome(), t.getPrefixo(), t.getPerfil(), t.getCriadoEm(),
                    t.getExpiraEm(), t.getUltimoUso(), Set.copyOf(t.getEscopos()), efetivos);
        }
    }

    /** Resposta da criação: o token completo aparece somente aqui. */
    public record ApiTokenCriado(ApiTokenDto info, String token) {
    }
}
