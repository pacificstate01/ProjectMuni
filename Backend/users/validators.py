import re

from django.core.exceptions import ValidationError


class ComplejidadPasswordValidator:
    """
    Character types every new password needs. Keep in sync with REQUISITOS_PASSWORD
    (frontend, utils/formHelpers.js). The length is checked by MinimumLengthValidator.
    """
    REQUISITOS = (
        (re.compile(r'[a-z]'), 'una letra minúscula'),
        (re.compile(r'[A-Z]'), 'una letra mayúscula'),
        (re.compile(r'[0-9]'), 'un número'),
        (re.compile(r'[@$!%*?&]'), 'un carácter especial (@$!%*?&)'),
    )

    def validate(self, password, user=None):
        faltantes = [texto for patron, texto in self.REQUISITOS if not patron.search(password)]
        if faltantes:
            raise ValidationError(f'La contraseña debe tener al menos {", ".join(faltantes)}.', code='password_sin_complejidad')

    def get_help_text(self):
        return f'Su contraseña debe tener al menos {", ".join(t for _, t in self.REQUISITOS)}.'
