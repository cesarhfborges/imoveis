package br.com.chfb.imoveis.listing.repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import br.com.chfb.imoveis.listing.dto.RelatorioAnuncio;
import br.com.chfb.imoveis.listing.dto.PainelAnuncios.Desempenho;

/**
 * Consultas de agregação dos painéis (SQL nativo, só leitura — exceto o registro da visita diária).
 * Em todas, {@code anuncianteId} nulo significa "todos os anúncios" (administração).
 */
@Repository
public class PainelRepository {

    private static final String FILTRO = " (cast(:anunciante as bigint) is null or i.anunciante_id = :anunciante) ";

    private final JdbcClient jdbc;

    public PainelRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Soma uma visita ao dia informado (cria a linha do dia na primeira visita). */
    public void registrarVisita(Long imovelId, LocalDate dia) {
        jdbc.sql("""
                insert into imovel_visitas_diarias (imovel_id, dia, total) values (:id, :dia, 1)
                on conflict (imovel_id, dia) do update set total = imovel_visitas_diarias.total + 1
                """).param("id", imovelId).param("dia", dia).update();
    }

    public Map<LocalDate, Long> visitasPorDia(Long anuncianteId, LocalDate inicio, LocalDate fim) {
        return porDia(jdbc.sql("""
                select v.dia, sum(v.total) from imovel_visitas_diarias v join imoveis i on i.id = v.imovel_id
                where v.dia between :inicio and :fim and""" + FILTRO + "group by v.dia")
                .param("inicio", inicio).param("fim", fim).param("anunciante", anuncianteId));
    }

    public Map<LocalDate, Long> contatosPorDia(Long anuncianteId, Instant inicio, String fuso) {
        return porDia(jdbc.sql("""
                select cast(c.criado_em at time zone :fuso as date), count(*) from contatos c
                join imoveis i on i.id = c.imovel_id
                where c.criado_em >= :inicio and""" + FILTRO + "group by 1")
                .param("fuso", fuso).param("inicio", java.sql.Timestamp.from(inicio)).param("anunciante", anuncianteId));
    }

    public Map<LocalDate, Long> anunciosNovosPorDia(Long anuncianteId, Instant inicio, String fuso) {
        return porDia(jdbc.sql("""
                select cast(i.criado_em at time zone :fuso as date), count(*) from imoveis i
                where i.criado_em >= :inicio and""" + FILTRO + "group by 1")
                .param("fuso", fuso).param("inicio", java.sql.Timestamp.from(inicio)).param("anunciante", anuncianteId));
    }

    /** Visualizações acumuladas agrupadas por uma coluna de {@code imoveis} (lista fixa, nunca vinda do usuário). */
    public List<Object[]> visitasAgrupadas(Long anuncianteId, Agrupamento por, int limite) {
        return jdbc.sql("select " + por.expressao + ", coalesce(sum(i.visualizacoes), 0), count(*) from imoveis i where"
                        + FILTRO + "group by " + por.expressao + " order by 2 desc, 3 desc limit :limite")
                .param("anunciante", anuncianteId).param("limite", limite)
                .query((rs, n) -> new Object[] {rs.getString(1), rs.getLong(2), rs.getLong(3)}).list();
    }

    public long contatosEntre(Long anuncianteId, Instant inicio, Instant fim) {
        return jdbc.sql("select count(*) from contatos c join imoveis i on i.id = c.imovel_id"
                        + " where c.criado_em >= :inicio and c.criado_em < :fim and" + FILTRO)
                .param("inicio", java.sql.Timestamp.from(inicio)).param("fim", java.sql.Timestamp.from(fim))
                .param("anunciante", anuncianteId).query(Long.class).single();
    }

    public long favoritos(Long anuncianteId) {
        return jdbc.sql("select count(*) from favoritos f join imoveis i on i.id = f.imovel_id where" + FILTRO)
                .param("anunciante", anuncianteId).query(Long.class).single();
    }

    public List<Desempenho> maisVistos(Long anuncianteId, int limite) {
        return jdbc.sql("""
                select i.id, i.titulo, i.bairro, i.cidade, i.status, i.visualizacoes,
                       (select count(*) from contatos c where c.imovel_id = i.id),
                       (select count(*) from favoritos f where f.imovel_id = i.id)
                from imoveis i where""" + FILTRO + "order by i.visualizacoes desc, i.id desc limit :limite")
                .param("anunciante", anuncianteId).param("limite", limite)
                .query((rs, n) -> new Desempenho(rs.getLong(1), String.format("IM-%06d", rs.getLong(1)),
                        rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getLong(6),
                        rs.getLong(7), rs.getLong(8)))
                .list();
    }

    // ------------------------------------------------------------------ relatório de um anúncio

    public Map<LocalDate, Long> visitasDoImovel(Long imovelId, LocalDate inicio, LocalDate fim) {
        return porDia(jdbc.sql("select dia, total from imovel_visitas_diarias where imovel_id = :i and dia between :inicio and :fim")
                .param("i", imovelId).param("inicio", inicio).param("fim", fim));
    }

    /** Contatos ou favoritos ({@code tabela}) do imóvel por dia, a partir de {@code inicio}. */
    public Map<LocalDate, Long> doImovelPorDia(String tabela, Long imovelId, Instant inicio, String fuso) {
        if (!tabela.equals("contatos") && !tabela.equals("favoritos")) {
            throw new IllegalArgumentException(tabela);
        }
        return porDia(jdbc.sql("select cast(criado_em at time zone :fuso as date), count(*) from " + tabela
                        + " where imovel_id = :i and criado_em >= :inicio group by 1")
                .param("fuso", fuso).param("i", imovelId).param("inicio", java.sql.Timestamp.from(inicio)));
    }

    public long favoritosDoImovel(Long imovelId) {
        return jdbc.sql("select count(*) from favoritos where imovel_id = :i").param("i", imovelId).query(Long.class).single();
    }

    /**
     * Soma de visitas e de contatos dos <b>outros</b> anúncios ativos do anunciante no período, e quantos são:
     * [visitas, contatos, anúncios].
     */
    public long[] outrosDoAnunciante(Long anuncianteId, Long imovelId, LocalDate inicio, LocalDate fim, Instant inicioInstante,
            Instant fimInstante) {
        return jdbc.sql("""
                select coalesce((select sum(v.total) from imovel_visitas_diarias v join imoveis i on i.id = v.imovel_id
                                  where i.anunciante_id = :a and i.id <> :i and i.status = 'ATIVO' and v.dia between :inicio and :fim), 0),
                       (select count(*) from contatos c join imoveis i on i.id = c.imovel_id
                         where i.anunciante_id = :a and i.id <> :i and i.status = 'ATIVO'
                           and c.criado_em >= :ini and c.criado_em < :fimi),
                       (select count(*) from imoveis i where i.anunciante_id = :a and i.id <> :i and i.status = 'ATIVO')
                """).param("a", anuncianteId).param("i", imovelId).param("inicio", inicio).param("fim", fim)
                .param("ini", java.sql.Timestamp.from(inicioInstante)).param("fimi", java.sql.Timestamp.from(fimInstante))
                .query((rs, n) -> new long[] {rs.getLong(1), rs.getLong(2), rs.getLong(3)}).single();
    }

    public List<RelatorioAnuncio.MudancaPreco> precos(Long imovelId) {
        return jdbc.sql("select alterado_em, preco_anterior, preco_novo from imovel_precos where imovel_id = :i order by alterado_em desc")
                .param("i", imovelId)
                .query((rs, n) -> new RelatorioAnuncio.MudancaPreco(rs.getTimestamp(1).toInstant(), rs.getBigDecimal(2), rs.getBigDecimal(3)))
                .list();
    }

    /** Contatos do imóvel criados a partir de {@code inicio}, por etapa atual. */
    public Map<String, Long> etapasDoImovel(Long imovelId, Instant inicio) {
        Map<String, Long> mapa = new HashMap<>();
        jdbc.sql("select etapa, count(*) from contatos where imovel_id = :i and criado_em >= :inicio group by etapa")
                .param("i", imovelId).param("inicio", java.sql.Timestamp.from(inicio))
                .query(rs -> {
                    mapa.put(rs.getString(1), rs.getLong(2));
                });
        return mapa;
    }

    /** Visitas presenciais pedidas a partir de {@code inicio}: [todas, confirmadas]. */
    public long[] agendamentosDoImovel(Long imovelId, Instant inicio) {
        return jdbc.sql("""
                select count(*), count(*) filter (where status = 'CONFIRMADA')
                from visitas where imovel_id = :i and criado_em >= :inicio
                """).param("i", imovelId).param("inicio", java.sql.Timestamp.from(inicio))
                .query((rs, n) -> new long[] {rs.getLong(1), rs.getLong(2)}).single();
    }

    /** Clientes logados cuja última abertura do imóvel foi a partir de {@code inicio}. */
    public long clientesLogados(Long imovelId, Instant inicio) {
        return jdbc.sql("select count(*) from imovel_vistos where imovel_id = :i and visto_em >= :inicio")
                .param("i", imovelId).param("inicio", java.sql.Timestamp.from(inicio)).query(Long.class).single();
    }

    /**
     * Anúncios ativos parecidos com o imóvel (mesmo tipo, finalidade e cidade; e mesmo bairro, se {@code bairro} não
     * for nulo), sem contar ele: quantos são, preço mediano/mínimo/máximo, preço/m² mediano, quantos custam menos
     * que {@code preco} e a soma das visitas deles no período.
     */
    public Semelhantes semelhantes(Long imovelId, String tipo, String finalidade, String uf, String cidade, String bairro,
            BigDecimal preco, LocalDate inicio, LocalDate fim) {
        return jdbc.sql("""
                with s as (
                    select i.id, i.preco, i.area_util from imoveis i
                    where i.status = 'ATIVO' and i.id <> :id and i.tipo = :tipo and i.finalidade = :fin
                      and i.uf = :uf and lower(i.cidade) = lower(:cidade)
                      and (cast(:bairro as varchar) is null or lower(i.bairro) = lower(cast(:bairro as varchar)))
                )
                select count(*),
                       percentile_cont(0.5) within group (order by s.preco),
                       min(s.preco), max(s.preco),
                       percentile_cont(0.5) within group (order by s.preco / s.area_util) filter (where s.area_util > 0),
                       count(*) filter (where s.preco < :preco),
                       coalesce((select sum(v.total) from imovel_visitas_diarias v
                                 where v.imovel_id in (select id from s) and v.dia between :inicio and :fim), 0)
                from s
                """).param("id", imovelId).param("tipo", tipo).param("fin", finalidade).param("uf", uf)
                .param("cidade", cidade).param("bairro", bairro).param("preco", preco)
                .param("inicio", inicio).param("fim", fim)
                .query((rs, n) -> new Semelhantes(rs.getLong(1), rs.getBigDecimal(2), rs.getBigDecimal(3),
                        rs.getBigDecimal(4), rs.getBigDecimal(5), rs.getLong(6), rs.getLong(7)))
                .single();
    }

    /**
     * Os {@code limite} anúncios ativos mais parecidos com o imóvel, na mesma cidade, tipo e finalidade, ordenados pela
     * "distância" (quanto menor, mais parecido). Entram na conta: distância pelo mapa (ou mesmo bairro, sem
     * coordenadas), mesmo início de endereço, área útil e área total (diferença proporcional), quartos, suítes e vagas.
     * A última coluna é essa distância, convertida pelo service em semelhança de 0 a 100.
     */
    public List<RelatorioAnuncio.Parecido> parecidos(Referencia r, int limite) {
        return jdbc.sql("""
                select * from (
                    select i.id, i.titulo, i.bairro, i.endereco, i.preco, i.area_util, i.area_total, i.quartos, i.suites,
                           i.vagas, d.km, d.mesma_rua,
                           -- proximidade: até 3 pontos (3 km ou mais longe; sem coordenadas, 0 no mesmo bairro e 1,5 fora)
                           coalesce(least(d.km, 3), case when lower(i.bairro) = lower(:bairro) then 0 else 1.5 end)
                           + case when d.mesma_rua then 0 else 1 end
                           + case when :area > 0 and i.area_util > 0 then least(abs(ln(i.area_util / :area)) * 3, 3) else 1 end
                           + case when :lote > 0 and i.area_total > 0 then least(abs(ln(i.area_total / :lote)) * 2, 2)
                                  when :lote > 0 then 1 else 0 end
                           + case when :quartos is not null and i.quartos is not null then least(abs(i.quartos - :quartos) * 0.7, 2)
                                  when :quartos is not null then 0.7 else 0 end
                           + case when :suites is not null and i.suites is not null then least(abs(i.suites - :suites) * 0.3, 1) else 0 end
                           + case when :vagas is not null and i.vagas is not null then least(abs(i.vagas - :vagas) * 0.4, 1.2) else 0 end
                           as distancia
                    from imoveis i
                    cross join lateral (
                        select case when :lat is not null and i.latitude is not null and i.longitude is not null then
                                    6371 * 2 * asin(sqrt(power(sin(radians(i.latitude - :lat) / 2), 2)
                                        + cos(radians(:lat)) * cos(radians(i.latitude)) * power(sin(radians(i.longitude - :lng) / 2), 2)))
                               end as km,
                               (:prefixo <> '' and upper(coalesce(i.endereco, '')) like :prefixo || '%') as mesma_rua
                    ) d
                    where i.status = 'ATIVO' and i.id <> :id and i.tipo = :tipo and i.finalidade = :fin
                      and i.uf = :uf and lower(i.cidade) = lower(:cidade)
                ) x
                order by x.distancia, x.id desc
                limit :limite
                """)
                .param("id", r.id()).param("tipo", r.tipo()).param("fin", r.finalidade()).param("uf", r.uf())
                .param("cidade", r.cidade()).param("bairro", r.bairro() == null ? "" : r.bairro())
                .param("area", r.areaUtil() == null ? BigDecimal.ZERO : r.areaUtil())
                .param("lote", r.areaTotal() == null ? BigDecimal.ZERO : r.areaTotal())
                .param("quartos", r.quartos(), java.sql.Types.INTEGER).param("suites", r.suites(), java.sql.Types.INTEGER)
                .param("vagas", r.vagas(), java.sql.Types.INTEGER)
                .param("lat", r.latitude(), java.sql.Types.NUMERIC).param("lng", r.longitude(), java.sql.Types.NUMERIC)
                .param("prefixo", r.prefixoEndereco()).param("limite", limite)
                .query((rs, n) -> {
                    BigDecimal preco = rs.getBigDecimal(5), area = rs.getBigDecimal(6);
                    double km = rs.getDouble(11);
                    Double distanciaKm = rs.wasNull() ? null : Math.round(km * 10) / 10.0;
                    double distancia = rs.getDouble(13);
                    return new RelatorioAnuncio.Parecido(rs.getLong(1), String.format("IM-%06d", rs.getLong(1)),
                            rs.getString(2), rs.getString(3), rs.getString(4), preco, area, rs.getBigDecimal(7),
                            (Integer) rs.getObject(8), (Integer) rs.getObject(9), (Integer) rs.getObject(10),
                            area != null && area.signum() > 0 ? preco.divide(area, 2, java.math.RoundingMode.HALF_UP) : null,
                            distanciaKm, rs.getBoolean(12), (int) Math.round(Math.max(0, 100 - distancia * 100 / DISTANCIA_MAXIMA)));
                })
                .list();
    }

    /** Soma dos tetos de cada critério de {@link #parecidos} (3 + 1 + 3 + 2 + 2 + 1 + 1,2): semelhança 0%. */
    private static final double DISTANCIA_MAXIMA = 13.2;

    /** Dados do anúncio usados para achar os parecidos ({@code prefixoEndereco} em maiúsculas, ou vazio). */
    public record Referencia(Long id, String tipo, String finalidade, String uf, String cidade, String bairro,
            String prefixoEndereco, BigDecimal areaUtil, BigDecimal areaTotal, Integer quartos, Integer suites,
            Integer vagas, BigDecimal latitude, BigDecimal longitude) {
    }

    /** Resultado de {@link #semelhantes}; preços nulos quando não há nenhum parecido. */
    public record Semelhantes(long total, BigDecimal precoMediano, BigDecimal precoMinimo, BigDecimal precoMaximo,
            BigDecimal precoM2Mediano, long maisBaratos, long visitas) {
    }

    private static Map<LocalDate, Long> porDia(JdbcClient.StatementSpec sql) {
        Map<LocalDate, Long> mapa = new HashMap<>();
        sql.query(rs -> {
            mapa.put(rs.getDate(1).toLocalDate(), rs.getLong(2));
        });
        return mapa;
    }

    /** Colunas permitidas para agrupar (evita SQL montado com texto externo). */
    public enum Agrupamento {
        CIDADE("i.cidade || '/' || i.uf"),
        BAIRRO("i.bairro || ' (' || i.cidade || ')'"),
        TIPO("i.tipo"),
        FINALIDADE("i.finalidade"),
        ANUNCIANTE("cast(i.anunciante_id as varchar)");

        final String expressao;

        Agrupamento(String expressao) {
            this.expressao = expressao;
        }
    }
}
