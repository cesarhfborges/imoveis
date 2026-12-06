package br.com.chfb.imoveis.coreapi.config;

import java.nio.file.Path;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import br.com.chfb.imoveis.coreapi.security.PermissaoInterceptor;

/** Serve os arquivos enviados (fotos, logos, favicon) em /app/public/uploads/** e confere as permissões do admin. */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    public static final String UPLOADS_PATH = "/app/public/uploads/";

    private final AppProperties props;

    public WebConfig(AppProperties props) {
        this.props = props;
    }

    /** Permissões da administração: @HasPermission nos endpoints de /app/admin e /api/v1/admin. */
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new PermissaoInterceptor());
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String local = Path.of(props.uploads().dir()).toAbsolutePath().normalize().toUri().toString();
        registry.addResourceHandler(UPLOADS_PATH + "**").addResourceLocations(local.endsWith("/") ? local : local + "/")
                .setCachePeriod(60 * 60 * 24 * 30);
    }
}
