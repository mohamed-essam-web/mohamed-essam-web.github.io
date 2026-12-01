using Microsoft.AspNetCore.Mvc.ApplicationModels;

namespace PortfolioApis.Host;

/// <summary>
/// Adds a URL prefix to every controller whose namespace starts with a given root.
/// The two project APIs are compiled into one assembly here, so namespaces (not assemblies)
/// are what tell their controllers apart.
/// </summary>
public sealed class RoutePrefixConvention : IApplicationModelConvention
{
    private readonly AttributeRouteModel _prefix;
    private readonly string _namespaceRoot;

    public RoutePrefixConvention(string prefix, string namespaceRoot)
    {
        _prefix = new AttributeRouteModel(new Microsoft.AspNetCore.Mvc.RouteAttribute(prefix));
        _namespaceRoot = namespaceRoot;
    }

    public void Apply(ApplicationModel application)
    {
        foreach (var controller in application.Controllers)
        {
            var ns = controller.ControllerType.Namespace ?? string.Empty;
            if (!ns.StartsWith(_namespaceRoot, System.StringComparison.Ordinal)) continue;

            foreach (var selector in controller.Selectors)
            {
                selector.AttributeRouteModel = selector.AttributeRouteModel is null
                    ? _prefix
                    : AttributeRouteModel.CombineAttributeRouteModel(_prefix, selector.AttributeRouteModel);
            }
        }
    }
}
