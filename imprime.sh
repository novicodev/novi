for f in /tmp/fotos/*.jpg; do base64 -w 8000 "$f" | sed "s#^#IMG $(basename "$f" .jpg) #"; done
