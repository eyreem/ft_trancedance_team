FROM postgres:16-alpine
RUN apk add --no-cache busybox-extras
COPY --chmod=755 backup.sh /opt/backup/backup.sh
ENTRYPOINT ["/opt/backup/backup.sh"]
CMD ["schedule"]
