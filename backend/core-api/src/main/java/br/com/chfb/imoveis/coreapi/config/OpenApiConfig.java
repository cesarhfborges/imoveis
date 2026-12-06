package br.com.chfb.imoveis.coreapi.config;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springdoc.core.customizers.GlobalOpenApiCustomizer;
import org.springdoc.core.customizers.GlobalOperationCustomizer;
import org.springdoc.core.models.GroupedOpenApi;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.AnnotatedElementUtils;

import br.com.chfb.imoveis.sharedkernel.security.HasPermission;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import io.swagger.v3.oas.models.tags.Tag;

/**
 * Documentação da API aberta ({@code /api/v1/**}) em {@code /api/docs}, com duas definições (seletor no topo):
 * <ul>
 *     <li><b>integracao</b> (sempre): consulta de imóveis + rotas do corretor/imobiliária;</li>
 *     <li><b>administracao</b>: rotas {@code /api/v1/admin/**}, só com {@code app.documentacao-api.administracao}
 *     (ligado em dev, desligado em produção).</li>
 * </ul>
 * Dentro de cada definição as operações são agrupadas por recurso (imóveis, anúncios, contatos, relatórios). Os
 * controllers são os mesmos do site, então essa organização é feita aqui, pelo caminho de cada operação.
 */
@Configuration
public class OpenApiConfig {

    static final String ESQUEMA = "token";
    /** Extensão interna: permissões da @HasPermission, usada e removida ao montar o documento. */
    static final String EXT_PERMISSOES = "x-permissoes";

    static final Tag IMOVEIS = new Tag().name("Imóveis")
            .description("Busca e consulta dos anúncios publicados no site (o mesmo que o visitante vê).");
    static final Tag ATENDIMENTO = new Tag().name("Contato com o anunciante")
            .description("Telefone do anunciante e envio de mensagem sobre um imóvel.");
    static final Tag ANUNCIOS = new Tag().name("Anúncios")
            .description("Cadastro e manutenção dos anúncios: criar, editar, mudar a situação e excluir.");
    static final Tag CONTATOS = new Tag().name("Contatos recebidos")
            .description("Mensagens recebidas pelos anúncios e o andamento de cada uma (etapas e anotações).");
    static final Tag RELATORIOS = new Tag().name("Relatórios e estatísticas")
            .description("Desempenho dos anúncios: visitas, contatos, favoritos e gráficos do painel.");
    /** Ordem em que os grupos aparecem. */
    static final List<Tag> ORDEM = List.of(IMOVEIS, ATENDIMENTO, ANUNCIOS, CONTATOS, RELATORIOS);

    @Bean
    OpenAPI documentacaoApi() {
        return new OpenAPI()
                .info(new Info().title("API aberta").version("v1").description("""
                        API para integrar outros sistemas ao portal: consulta de imóveis e gestão dos anúncios e \
                        contatos de corretores e imobiliárias.

                        **Autenticação:** gere um token em *Minha conta > Tokens da API* e envie em todas as \
                        chamadas: `Authorization: Bearer imv_…`. Use o botão **Authorize** para testar aqui.

                        **Permissões do token:** cada token recebe, na criação, as permissões que pode usar \
                        (consultar imóveis, ver ou editar anúncios, ver contatos…). Cada operação abaixo mostra a \
                        permissão exigida; sem ela, a resposta é `403`. As rotas `/api/v1/corretor/**` trabalham só \
                        com os anúncios e contatos do dono do token (corretor ou imobiliária).

                        **Erros:** respondidos em JSON com `status`, `error` e `message` (em português)."""))
                .servers(List.of(new Server().url("/").description("Este servidor")))
                .components(new Components().addSecuritySchemes(ESQUEMA, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("imv_…")
                        .description("Token da API (Minha conta > Tokens da API).")))
                .addSecurityItem(new SecurityRequirement().addList(ESQUEMA));
    }

    /** Integrações de corretores e imobiliárias: o que aparece em produção. */
    @Bean
    GroupedOpenApi integracao() {
        return GroupedOpenApi.builder().group("integracao").displayName("Corretores e imobiliárias")
                .pathsToMatch("/api/v1/imoveis", "/api/v1/imoveis/**", "/api/v1/corretor/**").build();
    }

    /** Rotas da administração: só onde {@code app.documentacao-api.administracao} estiver ligado. */
    @Bean
    @ConditionalOnProperty(name = "app.documentacao-api.administracao", havingValue = "true")
    GroupedOpenApi administracao() {
        return GroupedOpenApi.builder().group("administracao").displayName("Administração")
                .pathsToMatch("/api/v1/admin/**")
                .addOpenApiCustomizer(api -> api.info(new Info().title("API aberta: administração").version("v1").description("""
                        Rotas da administração: anúncios e contatos de **todos** os anunciantes. Exige token com \
                        perfil Administrador e a permissão indicada em cada operação: ela precisa estar entre as \
                        permissões do token **e** o dono precisa tê-la no painel.""")))
                .build();
    }

    /** Guarda as permissões da @HasPermission (classe e método) para o passo que conhece o caminho. */
    @Bean
    GlobalOperationCustomizer permissoesDaOperacao() {
        return (operation, handler) -> {
            List<String> exigencias = new ArrayList<>();
            for (HasPermission h : new HasPermission[] {
                    AnnotatedElementUtils.findMergedAnnotation(handler.getBeanType(), HasPermission.class),
                    AnnotatedElementUtils.findMergedAnnotation(handler.getMethod(), HasPermission.class) }) {
                if (h != null && h.value().length > 0) {
                    exigencias.add(Arrays.stream(h.value()).map(Permissao::name).collect(Collectors.joining(" ou ")));
                }
            }
            if (!exigencias.isEmpty()) {
                operation.addExtension(EXT_PERMISSOES, exigencias);
            }
            return operation;
        };
    }

    /** Grupos por recurso, permissões só nas rotas de administração e respostas de erro de autenticação. */
    @Bean
    GlobalOpenApiCustomizer organizarDocumentacao() {
        return OpenApiConfig::organizar;
    }

    static void organizar(OpenAPI api) {
        if (api.getPaths() == null) {
            return;
        }
        Set<Tag> usados = new LinkedHashSet<>();
        api.getPaths().forEach((caminho, item) -> {
            Tag grupo = grupo(caminho);
            usados.add(grupo);
            boolean admin = caminho.startsWith("/api/v1/admin/");
            for (Operation op : item.readOperations()) {
                op.setTags(List.of(grupo.getName()));
                Object permissoes = op.getExtensions() == null ? null : op.getExtensions().remove(EXT_PERMISSOES);
                if (op.getExtensions() != null && op.getExtensions().isEmpty()) {
                    op.setExtensions(null);
                }
                op.setDescription(juntar(op.getDescription(), textoPermissao(permissoes, admin)));
                respostasPadrao(op);
            }
        });
        api.setTags(ORDEM.stream().filter(usados::contains).toList());
    }

    /** Recurso de cada caminho (o prefixo do perfil, corretor ou admin, não muda o grupo). */
    static Tag grupo(String caminho) {
        if (caminho.startsWith("/api/v1/imoveis")) {
            return caminho.endsWith("/telefone") || caminho.endsWith("/contato") ? ATENDIMENTO : IMOVEIS;
        }
        String recurso = caminho.replaceFirst("^/api/v1/(corretor|admin)", "");
        if (recurso.endsWith("/relatorio") || recurso.startsWith("/anuncios/")) {
            return RELATORIOS;
        }
        return recurso.startsWith("/contatos") ? CONTATOS : ANUNCIOS;
    }

    /** Permissão que o token precisa ter (escopo); na administração, o dono também precisa tê-la no painel. */
    @SuppressWarnings("unchecked")
    static String textoPermissao(Object permissoes, boolean admin) {
        List<String> lista = permissoes instanceof List<?> l ? (List<String>) l : List.of();
        if (lista.isEmpty()) {
            return "**Permissão do token:** nenhum token tem acesso a esta rota.";
        }
        String exigidas = lista.stream().map(p -> "`" + p.replace(" ou ", "` ou `") + "`")
                .collect(Collectors.joining(" **e** "));
        return "**Permissão do token:** " + exigidas + (admin ? " (e o dono do token precisa tê-la no painel)." : ".");
    }

    private static String juntar(String a, String b) {
        return a == null || a.isBlank() ? b : a + "\n\n" + b;
    }

    private static void respostasPadrao(Operation op) {
        if (op.getResponses() == null) {
            return;
        }
        op.getResponses().putIfAbsent("401", new ApiResponse().description("Token ausente, inválido ou revogado."));
        op.getResponses().putIfAbsent("403",
                new ApiResponse().description("O token não tem o perfil ou a permissão exigida."));
    }
}
