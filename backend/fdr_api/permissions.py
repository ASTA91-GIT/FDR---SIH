from rest_framework import permissions


class IsOfficerOrAdmin(permissions.BasePermission):
    message = 'Only authorized AICTE Officers or Platform Administrators may perform this regulatory action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role in ('OFFICER', 'ADMIN')
        )


class IsAdminRole(permissions.BasePermission):
    message = 'Only Platform Administrators may modify system configuration or user roles.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'ADMIN'
        )
