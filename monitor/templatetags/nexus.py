import re
from functools import lru_cache

from django import template
from django.conf import settings
from django.utils.html import format_html
from django.utils.safestring import mark_safe

register = template.Library()


@register.simple_tag(takes_context=True)
def asset(context, path):
    """URL of a static file: /static/... in development, relative in the export."""
    return context["asset_prefix"] + path


@register.simple_tag
def icon(name, cls=""):
    if name not in _symbols():
        raise template.TemplateSyntaxError(f"Unknown icon: {name}")
    return format_html(
        '<svg class="icon {}" aria-hidden="true"><use href="#i-{}"></use></svg>', cls, name
    )


@register.simple_tag
def icon_sprite():
    return _sprite()


@lru_cache
def _symbols():
    """Every UI icon lives in one file: static/icons/ui-icons.svg."""
    text = (settings.BASE_DIR / "static/icons/ui-icons.svg").read_text(encoding="utf-8")
    return dict(re.findall(r'(?s)(?=<symbol id="i-([\w-]+)")(<symbol.*?</symbol>)', text))


@lru_cache
def _sprite():
    """Inline every UI icon once per page, so icons also work from file://."""
    return mark_safe('<svg class="sprite" aria-hidden="true">' + "".join(_symbols().values()) + "</svg>")
